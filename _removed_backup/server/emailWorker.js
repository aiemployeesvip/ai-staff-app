// Checks every connected mailbox on a timer, saves new emails, and has Bonsai read each one and
// draft a reply. NOTHING IS SENT HERE: every draft waits for a person to approve it in the app.
import { triageEmail } from './bonsai.js';
import { config } from './config.js';
import { db } from './db.js';
import { looksLikeInjection, riskyThings } from './emailSafety.js';
import { explain, fetchNew } from './mail.js';

const running = new Set();   // mailbox ids being synced right now
let triaging = false;

export async function syncMailbox(mb) {
  const key = String(mb._id);
  if (running.has(key)) return { skipped: true };
  running.add(key);
  try {
    const { messages, lastUid } = await fetchNew(mb, { sinceDays: config.firstSyncDays, max: config.firstSyncMax });
    let added = 0;
    for (const m of messages) {
      if (m.fromAddr === mb.address.toLowerCase()) continue;   // our own sent mail
      const r = await db.emails.updateOne(
        { businessId: mb.businessId, mailboxId: mb._id, uid: m.uid },
        { $setOnInsert: { ...m, businessId: mb.businessId, mailboxId: mb._id, handledBy: 'ava', status: m.automated ? 'no-reply' : 'new', note: m.automated ? 'Newsletter or automated email: no reply needed.' : null, createdAt: new Date() } },
        { upsert: true },
      );
      if (r.upsertedCount) added++;
    }
    await db.mailboxes.updateOne({ _id: mb._id }, { $set: { lastUid, lastSyncAt: new Date(), status: 'ok', error: null } });
    return { added };
  } catch (e) {
    await db.mailboxes.updateOne({ _id: mb._id }, { $set: { status: 'error', error: explain(e), lastSyncAt: new Date() } });
    return { error: explain(e) };
  } finally {
    running.delete(key);
  }
}

/** Have Bonsai read waiting emails, one at a time (oldest first). */
export async function triageWaiting() {
  if (triaging) return;
  triaging = true;
  try {
    for (;;) {
      const email = await db.emails.findOneAndUpdate({ status: 'new' }, { $set: { status: 'drafting' } }, { sort: { date: 1 }, returnDocument: 'after' });
      if (!email) break;
      const [mb, biz] = await Promise.all([db.mailboxes.findOne({ _id: email.mailboxId }), db.businesses.findOne({ _id: email.businessId })]);
      if (!mb || biz?.pausedAll) { await db.emails.updateOne({ _id: email._id }, { $set: { status: 'new' } }); break; }
      if (looksLikeInjection(email.subject, email.body)) {
        // Don't let the model read it at all: it's trying to give the AI orders.
        await db.emails.updateOne({ _id: email._id }, { $set: {
          status: 'handed-off', category: 'suspicious', draft: null, flags: ['tries to give the AI instructions'],
          summary: 'This email tries to give the AI instructions. It may be a scam.',
          note: '⚠ Possible scam: this email tries to give the AI instructions, so no reply was drafted. Read it yourself before doing anything.',
          triagedAt: new Date(),
        } });
        continue;
      }
      try {
        const t = await triageEmail({ businessId: biz._id, business: biz.name, mailbox: mb.address, signature: mb.signature, from: `${email.from} <${email.fromAddr}>`, subject: email.subject, body: email.body });
        const needsReply = !!t.draft;
        const flags = needsReply ? riskyThings(t.draft) : [];
        await db.emails.updateOne({ _id: email._id }, { $set: {
          status: needsReply ? 'needs-you' : 'no-reply', category: t.category, summary: t.summary, draft: t.draft || null, flags,
          why: !needsReply ? null
            : flags.length ? `⚠ Check this draft carefully: it mentions ${flags.join(', ')}. Make sure nothing is promised that you haven’t agreed to.`
            : t.category === 'urgent' ? 'Marked urgent. Every reply waits for your OK.' : 'Every reply waits for your OK.',
          note: needsReply ? null : `No reply needed (${t.category === 'spam' ? 'looks like spam' : 'for your information'}). ${t.summary}`.trim(),
          triagedAt: new Date(),
        } });
      } catch (e) {
        await db.emails.updateOne({ _id: email._id }, { $set: { status: 'new', note: `Bonsai couldn’t read it yet (${e.message}). Will try again.` } });
        break;   // Bonsai is down or slow: try again next round
      }
    }
  } finally {
    triaging = false;
  }
}

export async function syncAll() {
  const paused = new Set((await db.businesses.find({ pausedAll: true }, { projection: { _id: 1 } }).toArray()).map((b) => String(b._id)));
  for (const mb of await db.mailboxes.find({}).toArray()) {
    if (!paused.has(String(mb.businessId))) await syncMailbox(mb);
  }
  await triageWaiting();
}

export function startEmailWorker() {
  const tick = () => syncAll().catch((e) => console.error('email worker:', e.message));
  setTimeout(tick, 2000);
  return setInterval(tick, config.emailPollSecs * 1000);
}
