// MongoDB connection and collections. Every document carries businessId so each business only sees its own data.
import { MongoClient, ObjectId } from 'mongodb';
import { config } from './config.js';

let client;
export const db = {};

export async function connectDb() {
  client = new MongoClient(config.mongoUrl, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  const d = client.db(config.mongoDb);
  for (const name of ['businesses', 'users', 'sessions', 'mailboxes', 'emails', 'agentTasks', 'audit', 'aiConnections', 'listings', 'onboarding', 'scheduledPosts', 'postLog', 'textnowOutbox', 'messageSettings']) db[name] = d.collection(name);
  await db.users.createIndex({ email: 1 }, { unique: true });
  await db.sessions.createIndex({ tokenHash: 1 }, { unique: true });
  await db.sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });   // Mongo deletes expired sessions
  await db.mailboxes.createIndex({ businessId: 1, address: 1 }, { unique: true });
  await db.emails.createIndex({ businessId: 1, mailboxId: 1, uid: 1 }, { unique: true });
  await db.emails.createIndex({ businessId: 1, date: -1 });
  await db.agentTasks.createIndex({ businessId: 1, createdAt: -1 });
  await db.audit.createIndex({ businessId: 1, at: -1 });
  await db.aiConnections.createIndex({ businessId: 1, provider: 1 }, { unique: true });
  await db.listings.createIndex({ businessId: 1, clientId: 1 }, { unique: true });
  await db.onboarding.createIndex({ businessId: 1 }, { unique: true });
  await db.scheduledPosts.createIndex({ status: 1, runAt: 1 });   // the scheduler polls due posts
  await db.postLog.createIndex({ businessId: 1, at: -1 });        // every post attempt, success or fail
  await db.postLog.createIndex({ platform: 1, status: 1 });
  await db.textnowOutbox.createIndex({ status: 1, at: 1 });       // texts Morgan wants to send back
  return d;
}

export const closeDb = () => client?.close();
export const oid = (id) => { try { return new ObjectId(String(id)); } catch { return null; } };

/** Record who did what (shown later in the Audit log). */
export const audit = (businessId, who, what, details = {}) =>
  db.audit.insertOne({ businessId, who, what, details, at: new Date() }).catch(() => {});
