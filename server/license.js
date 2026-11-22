// License gate. Each copy of the app must be unlocked with a license key that YOU issue (signed with a
// private key only you hold -- see scripts/make-license.mjs). The app verifies the key's signature with
// the public key below, which is safe to ship. Without a valid key the app's features are locked.
//
// A key is: base64url(JSON payload) + "." + base64url(ed25519 signature of the payload).
// Payload: { name, email?, plan?, issued, expires?, machine? }.
//  - expires (ms epoch): the key stops working after this (for trials / subscriptions). Omit = forever.
//  - machine (hex): if set, the key only works on that one computer (machineId() below).
import { createVerify, verify as edVerify, createPublicKey, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { hostname, networkInterfaces, homedir } from 'node:os';
import { DATA_DIR } from './config.js';

const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAs6VVLZyYUkYVHTV19JPrlFL1a1SUjDQII89baNzPlhs=
-----END PUBLIC KEY-----`;

const b64urlToBuf = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const LICENSE_FILE = join(DATA_DIR, 'license.json');

/** A stable, non-identifying fingerprint of this computer (for machine-locked keys). */
export function machineId() {
  const macs = Object.values(networkInterfaces()).flat().filter((n) => n && !n.internal && n.mac && n.mac !== '00:00:00:00:00:00').map((n) => n.mac).sort();
  return createHash('sha256').update(hostname() + '|' + (macs[0] || homedir())).digest('hex').slice(0, 24);
}

/** Verify a license key string. Returns { ok, payload } or { ok:false, reason }. */
export function verifyKey(key) {
  try {
    const [p, sig] = String(key).trim().split('.');
    if (!p || !sig) return { ok: false, reason: 'That key is not in the right format.' };
    const payloadBuf = b64urlToBuf(p);
    const pub = createPublicKey(PUBLIC_KEY);
    if (!edVerify(null, payloadBuf, pub, b64urlToBuf(sig))) return { ok: false, reason: 'That key is not valid (wrong signature).' };
    const payload = JSON.parse(payloadBuf.toString('utf8'));
    if (payload.expires && Date.now() > payload.expires) return { ok: false, reason: 'That key has expired.', payload };
    if (payload.machine && payload.machine !== machineId()) return { ok: false, reason: 'That key is for a different computer.', payload };
    return { ok: true, payload };
  } catch (e) { return { ok: false, reason: 'That key could not be read.' }; }
}

let cached = null;
/** The license this computer is activated with, or null. */
export function currentLicense() {
  if (cached) return cached;
  try {
    const saved = JSON.parse(readFileSync(LICENSE_FILE, 'utf8'));
    const v = verifyKey(saved.key);
    if (v.ok) { cached = { key: saved.key, ...v.payload }; return cached; }
  } catch { /* none */ }
  return null;
}

/** Save and activate a key on this computer. Returns { ok } or { ok:false, reason }. */
export function activate(key) {
  const v = verifyKey(key);
  if (!v.ok) return v;
  mkdirSync(DATA_DIR, { recursive: true });
  writeFileSync(LICENSE_FILE, JSON.stringify({ key: String(key).trim(), activatedAt: new Date().toISOString() }, null, 2));
  cached = { key: String(key).trim(), ...v.payload };
  return { ok: true, payload: v.payload };
}

export function licenseStatus() {
  const lic = currentLicense();
  if (!lic) return { licensed: false };
  return { licensed: true, name: lic.name, plan: lic.plan || 'standard', expires: lic.expires || null };
}

// A free trial on first run, so a new copy works out of the box for a while. Off if LICENSE_REQUIRED=strict.
const TRIAL_DAYS = Number(process.env.LICENSE_TRIAL_DAYS || 14);
const TRIAL_FILE = join(DATA_DIR, '.first-run');
export function trialStatus() {
  if (process.env.LICENSE_REQUIRED === 'strict' || TRIAL_DAYS <= 0) return { active: false, daysLeft: 0 };
  try {
    let started;
    if (existsSync(TRIAL_FILE)) started = Number(readFileSync(TRIAL_FILE, 'utf8').trim());
    else { started = Date.now(); mkdirSync(DATA_DIR, { recursive: true }); writeFileSync(TRIAL_FILE, String(started)); }
    const daysLeft = Math.ceil((started + TRIAL_DAYS * 86400_000 - Date.now()) / 86400_000);
    return { active: daysLeft > 0, daysLeft: Math.max(0, daysLeft) };
  } catch { return { active: false, daysLeft: 0 }; }
}

/** The whole gate: is this copy allowed to use its features right now? */
export function unlocked() {
  if (currentLicense()) return { ok: true, via: 'license' };
  const t = trialStatus();
  if (t.active) return { ok: true, via: 'trial', daysLeft: t.daysLeft };
  return { ok: false, reason: process.env.LICENSE_REQUIRED === 'strict' ? 'This copy needs a license key to use.' : 'Your free trial has ended. Enter a license key to keep using it.' };
}
