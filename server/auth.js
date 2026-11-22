// Real sign-in: scrypt password hashes, random session tokens (only their hashes are stored).
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { audit, db } from './db.js';

const scrypt = promisify(_scrypt);
const SESSION_DAYS = 30;
const sha = (t) => createHash('sha256').update(t).digest('hex');

async function hashPassword(pw) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function checkPassword(pw, stored) {
  const [, salt, key] = String(stored).split('$');
  if (!salt || !key) return false;
  const got = await scrypt(pw, Buffer.from(salt, 'base64'), 64);
  const want = Buffer.from(key, 'base64');
  return got.length === want.length && timingSafeEqual(got, want);
}

// Slow down password guessing: 8 tries per email per 15 minutes.
const tries = new Map();
function tooMany(email) {
  const now = Date.now();
  const list = (tries.get(email) || []).filter((t) => now - t < 15 * 60_000);
  tries.set(email, list);
  return list.length >= 8;
}

const publicUser = (u, b) => ({ id: String(u._id), name: u.name, email: u.email, business: b?.name || '', role: u.role });

async function newSession(user) {
  const token = randomBytes(32).toString('base64url');
  await db.sessions.insertOne({ tokenHash: sha(token), userId: user._id, businessId: user.businessId, createdAt: new Date(), expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000) });
  return token;
}

export class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

export async function signup({ name, business, email, password }) {
  email = String(email || '').trim().toLowerCase();
  if (!validEmail(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (!String(name || '').trim() || !String(business || '').trim()) throw new HttpError(400, 'Enter your name and business name.');
  if (String(password || '').length < 8) throw new HttpError(400, 'Use at least 8 characters for your password.');
  if (await db.users.findOne({ email })) throw new HttpError(409, 'That email already has an account. Sign in instead.');
  const biz = { name: String(business).trim(), pausedAll: false, createdAt: new Date() };
  const { insertedId: businessId } = await db.businesses.insertOne(biz);
  const user = { email, name: String(name).trim(), role: 'Owner', businessId, passHash: await hashPassword(password), createdAt: new Date() };
  const { insertedId } = await db.users.insertOne(user);
  user._id = insertedId;
  await audit(businessId, user.name, 'Created the account');
  return { user: publicUser(user, biz), token: await newSession(user) };
}

export async function login({ email, password }) {
  email = String(email || '').trim().toLowerCase();
  if (tooMany(email)) throw new HttpError(429, 'Too many tries. Wait 15 minutes and try again.');
  const user = await db.users.findOne({ email });
  if (!user || !(await checkPassword(String(password || ''), user.passHash))) {
    tries.get(email).push(Date.now());
    throw new HttpError(401, 'That email and password don’t match.');
  }
  const biz = await db.businesses.findOne({ _id: user.businessId });
  return { user: publicUser(user, biz), token: await newSession(user) };
}

/** Returns { user, business } for a request's Bearer token, or throws 401. */
export async function authenticate(req) {
  const m = (req.headers.authorization || '').match(/^Bearer (.+)$/);
  if (!m) throw new HttpError(401, 'Sign in first.');
  const s = await db.sessions.findOne({ tokenHash: sha(m[1]), expiresAt: { $gt: new Date() } });
  if (!s) throw new HttpError(401, 'Your session ended. Sign in again.');
  const [user, business] = await Promise.all([db.users.findOne({ _id: s.userId }), db.businesses.findOne({ _id: s.businessId })]);
  if (!user || !business) throw new HttpError(401, 'Sign in again.');
  return { user, business, tokenHash: s.tokenHash, publicUser: publicUser(user, business) };
}

export const logout = (tokenHash) => db.sessions.deleteOne({ tokenHash });
