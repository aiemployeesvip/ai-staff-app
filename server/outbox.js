// Texts Morgan wants to send back on his own (not as a direct reply) -- e.g. "On it" when a scheduled
// post starts and "Done" when it finishes. The TextNow watcher polls takePending() and sends them.
import { db } from './db.js';

export async function queueText(to, text) {
  if (!to || !text) return;
  await db.textnowOutbox.insertOne({ to: String(to).slice(0, 40), text: String(text).slice(0, 1500), status: 'pending', at: new Date() });
}

// Atomically hand the watcher the pending texts (marks them sent so they go out once).
export async function takePending(max = 10) {
  const out = [];
  while (out.length < max) {
    const doc = await db.textnowOutbox.findOneAndUpdate(
      { status: 'pending' },
      { $set: { status: 'sent', sentAt: new Date() } },
      { sort: { at: 1 }, returnDocument: 'after' },
    );
    if (!doc) break;
    out.push({ to: doc.to, text: doc.text });
  }
  return out;
}
