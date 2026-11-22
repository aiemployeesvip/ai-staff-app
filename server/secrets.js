// Encrypts stored secrets (email app passwords, keys) with AES-256-GCM.
// The key comes from SECRET_KEY, or is created once in ~/.local/share/ai-staff/secret.key (readable only by you).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config, DATA_DIR } from './config.js';

function loadKey() {
  if (config.secretKey) return Buffer.from(config.secretKey, 'base64');
  const file = join(DATA_DIR, 'secret.key');
  if (!existsSync(file)) {
    mkdirSync(DATA_DIR, { recursive: true });
    writeFileSync(file, randomBytes(32).toString('base64'), { mode: 0o600 });
  }
  return Buffer.from(readFileSync(file, 'utf8').trim(), 'base64');
}
const KEY = loadKey();
if (KEY.length !== 32) throw new Error('SECRET_KEY must be 32 bytes (base64)');

export function seal(text) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', KEY, iv);
  const data = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return { iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}

export function unseal(box) {
  const d = createDecipheriv('aes-256-gcm', KEY, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8');
}
