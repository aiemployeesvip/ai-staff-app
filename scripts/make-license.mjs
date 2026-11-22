// Issue a license key. Run this on YOUR computer only -- it needs your private key, which never ships.
//
//   node scripts/make-license.mjs --name "Jane's Bakery" --email jane@x.com
//   node scripts/make-license.mjs --name "Trial User" --days 30
//   node scripts/make-license.mjs --name "One PC" --machine 3f9a...   (lock to one computer)
//
// The machine id is shown in the app (Settings) or printed by:  node scripts/make-license.mjs --whoami
import { sign as edSign } from 'node:crypto';
import { createPrivateKey } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';

const KEY_PATH = process.env.LICENSE_PRIVATE_KEY || join(homedir(), 'ai-staff-license-keys', 'private-key.pem');
const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) { const k = a.slice(2); const v = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; args[k] = v; }
}

if (args.whoami) { const { machineId } = await import('../server/license.js'); console.log('This computer id:', machineId()); process.exit(0); }
if (!args.name) { console.log('Usage: node scripts/make-license.mjs --name "Customer" [--email x] [--plan pro] [--days 30] [--machine <id>]'); process.exit(1); }

let priv;
try { priv = createPrivateKey(readFileSync(KEY_PATH, 'utf8')); }
catch { console.error(`Can't read the private key at ${KEY_PATH}. Set LICENSE_PRIVATE_KEY, or keep it at ~/ai-staff-license-keys/private-key.pem`); process.exit(1); }

const payload = { name: String(args.name), issued: Date.now() };
if (args.email) payload.email = String(args.email);
if (args.plan) payload.plan = String(args.plan);
if (args.days) payload.expires = Date.now() + Number(args.days) * 86400_000;
if (args.machine && args.machine !== true) payload.machine = String(args.machine);

const payloadBuf = Buffer.from(JSON.stringify(payload), 'utf8');
const key = `${b64url(payloadBuf)}.${b64url(edSign(null, payloadBuf, priv))}`;

console.log('\nLicense key for', JSON.stringify(payload.name) + ':\n');
console.log(key);
console.log('\nPayload:', JSON.stringify(payload));
if (payload.expires) console.log('Expires:', new Date(payload.expires).toDateString());
if (payload.machine) console.log('Locked to computer:', payload.machine);
