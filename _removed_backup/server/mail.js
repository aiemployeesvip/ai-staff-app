// Real email: read with IMAP (ImapFlow), send with SMTP (Nodemailer).
// Gmail works with an app password: imap.gmail.com:993 and smtp.gmail.com:465.
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import { unseal } from './secrets.js';

const imapClient = (mb, pass) => new ImapFlow({
  host: mb.imap.host, port: mb.imap.port, secure: mb.imap.port === 993,
  auth: { user: mb.address, pass }, logger: false, socketTimeout: 60_000,
});
const smtpClient = (mb, pass) => nodemailer.createTransport({
  host: mb.smtp.host, port: mb.smtp.port, secure: mb.smtp.port === 465, auth: { user: mb.address, pass },
});

/** Friendly versions of the errors people actually hit. */
export function explain(err) {
  const t = `${err?.responseText || ''} ${err?.response || ''} ${err?.message || ''}`;
  if (/Application-specific password|InvalidSecondFactor|app password/i.test(t)) return 'Gmail wants an app password, not your normal password. Create one at myaccount.google.com/apppasswords.';
  if (/AUTHENTICATIONFAILED|Invalid credentials|authentication failed|535|Username and Password not accepted/i.test(t)) return 'The email or password was rejected. For Gmail, use a 16-letter app password.';
  if (/IMAP access is disabled|web login required/i.test(t)) return 'IMAP is turned off for this account. Turn it on in Gmail settings → Forwarding and POP/IMAP.';
  if (/ENOTFOUND|EAI_AGAIN/i.test(t)) return 'Couldn’t find that mail server. Check the server name.';
  if (/ECONNREFUSED|ETIMEDOUT|timeout/i.test(t)) return 'Couldn’t reach the mail server. Check the server and port.';
  return (err?.message || 'Something went wrong with the mail server.').slice(0, 200);
}

/** Try both reading and sending before saving a mailbox. Throws with a friendly message. */
export async function testMailbox(mb, pass) {
  const imap = imapClient(mb, pass);
  try {
    await imap.connect();
    await imap.mailboxOpen('INBOX', { readOnly: true });
  } catch (e) { throw new Error(explain(e)); }
  finally { await imap.logout().catch(() => {}); }
  try { await smtpClient(mb, pass).verify(); } catch (e) { throw new Error('Reading works, but sending failed: ' + explain(e)); }
}

/**
 * Read new messages from INBOX since lastUid (or the last few days on the first run).
 * Doesn't mark anything as read. Returns { messages: [...], lastUid }.
 */
export async function fetchNew(mb, { sinceDays = 3, max = 25 } = {}) {
  const pass = unseal(mb.secret);
  const client = imapClient(mb, pass);
  await client.connect();
  const lock = await client.getMailboxLock('INBOX');
  try {
    let uids;
    if (mb.lastUid) {
      uids = (await client.search({ uid: `${mb.lastUid + 1}:*` }, { uid: true })) || [];
      uids = uids.filter((u) => u > mb.lastUid);
    } else {
      uids = (await client.search({ since: new Date(Date.now() - sinceDays * 86400_000) }, { uid: true })) || [];
      uids = uids.slice(-max);
    }
    if (!uids.length) return { messages: [], lastUid: mb.lastUid || (client.mailbox.uidNext ? client.mailbox.uidNext - 1 : 0) };
    const messages = [];
    for await (const msg of client.fetch(uids, { uid: true, source: true }, { uid: true })) {
      const p = await simpleParser(msg.source);
      const from = p.from?.value?.[0] || {};
      messages.push({
        uid: msg.uid,
        messageId: p.messageId || null,
        references: [].concat(p.references || []),
        from: from.name || from.address || 'Unknown sender',
        fromAddr: (from.address || '').toLowerCase(),
        replyTo: (p.replyTo?.value?.[0]?.address || '').toLowerCase() || null,
        to: p.to?.text || '',
        subject: p.subject || '(no subject)',
        date: p.date || new Date(),
        body: (p.text || '').trim().slice(0, 20000),
        automated: !!(p.headers.get('list-unsubscribe') || p.headers.get('list-id') || /^(no-?reply|notifications?|mailer-daemon)@/i.test(from.address || '')
          || ['bulk', 'list', 'junk'].includes(String(p.headers.get('precedence') || '').toLowerCase())),
      });
    }
    return { messages, lastUid: Math.max(mb.lastUid || 0, ...uids) };
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
}

/** Send a reply in the same thread (Gmail files it in Sent automatically). Marks the original as read. */
export async function sendReply(mb, email, text, fromName) {
  const pass = unseal(mb.secret);
  const subject = /^re:/i.test(email.subject) ? email.subject : `Re: ${email.subject}`;
  const refs = [...(email.references || []), email.messageId].filter(Boolean);
  const info = await smtpClient(mb, pass).sendMail({
    from: fromName ? { name: fromName, address: mb.address } : mb.address,
    to: email.replyTo || email.fromAddr,
    subject, text,
    ...(email.messageId ? { inReplyTo: email.messageId, references: refs } : {}),
  });
  // Best effort: mark the original as read in the inbox
  try {
    const client = imapClient(mb, pass);
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try { await client.messageFlagsAdd(String(email.uid), ['\\Seen'], { uid: true }); } finally { lock.release(); await client.logout().catch(() => {}); }
  } catch { /* not important */ }
  return info.messageId;
}
