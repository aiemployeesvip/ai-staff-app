// Settings for the backend. Override any of these in server/.env (KEY=value per line) or the environment.
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const fromFile = {};
try {
  for (const line of readFileSync(new URL('./.env', import.meta.url), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !line.trim().startsWith('#')) fromFile[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* no server/.env: use defaults */ }
const env = (k, d) => process.env[k] ?? fromFile[k] ?? d;

// Where the app keeps its data: the normal place for each system.
const DEFAULT_DATA = process.platform === 'win32' ? join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'ai-staff')
  : process.platform === 'darwin' ? join(homedir(), 'Library', 'Application Support', 'ai-staff')
  : join(homedir(), '.local/share/ai-staff');
export const DATA_DIR = env('AI_STAFF_DATA', DEFAULT_DATA);
export const RECIPE_DIR = join(DATA_DIR, 'recipes');   // the user's own recorded posts (override the built-in ones)

export const config = {
  port: Number(env('PORT', 8787)),
  host: env('HOST', '127.0.0.1'),                         // only this computer can reach the API
  mongoUrl: env('MONGODB_URI', 'mongodb://127.0.0.1:27017'),
  mongoDb: env('MONGODB_DB', 'ai_staff'),
  secretKey: env('SECRET_KEY', ''),                        // base64, 32 bytes; created automatically if empty

  // Bonsai (the brain): your llama-server, OpenAI-compatible
  bonsaiUrl: env('BONSAI_URL', 'http://127.0.0.1:8082/v1/chat/completions'),
  bonsaiModel: env('BONSAI_MODEL', 'bonsai'),

  // Voice: speech-to-text and text-to-speech engines (both OpenAI-compatible, on this computer).
  sttUrl: env('STT_URL', 'http://127.0.0.1:8084/v1/audio/transcriptions'),
  sttModel: env('STT_MODEL', '.nemotron-speech-streaming-en-0.6b.q8_0.gguf'),
  ttsUrl: env('TTS_URL', 'http://127.0.0.1:8083/v1/audio/speech'),
  ttsModel: env('TTS_MODEL', 'qwen-talker-0.6b-customvoice-Q4_K_M.gguf'),
  ttsVoice: env('TTS_VOICE', 'ryan'),

  // Remy's image to image (needs ChatGPT / OpenAI connected on AI connections)
  imageModel: env('IMAGE_MODEL', 'gpt-image-1'),

  // GUI-Owl agent (the hands + eyes)
  owlAgent: env('OWL_AGENT', join(homedir(), 'Desktop/GUI-Owl-Zoom/owl_agent.py')),
  owlPython: env('OWL_PYTHON', join(homedir(), 'gui-owl-tools/screen-parser/.venv/bin/python')),
  owlMaxSecs: Number(env('OWL_MAX_SECS', 900)),
  // TextNow bridge: the watcher POSTs incoming texts here. The secret must match the watcher's
  // TEXTNOW_SECRET. textnowOwnerEmail ties the number to one business (defaults to the only one).
  textnowSecret: env('TEXTNOW_SECRET', ''),
  textnowOwnerEmail: env('TEXTNOW_OWNER_EMAIL', ''),
  // Platforms "post to all socials" skips (comma-separated ids: x,facebook,linkedin,instagram,tiktok,youtube).
  broadcastSkip: env('BROADCAST_SKIP', '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  // The poster attaches to your real Chrome over CDP (same one the TextNow watcher uses), so posts run
  // in your genuine logged-in browser -- no automation flags, works minimized.
  posterCdp: env('POSTER_CDP', env('TEXTNOW_CDP', 'http://127.0.0.1:9222')),
  owlVisionUrl: env('OWL_VISION_URL', 'http://127.0.0.1:8081/v1/chat/completions'),   // GUI-Owl: the poster's eyes

  // Email
  emailPollSecs: Number(env('EMAIL_POLL_SECS', 60)),
  firstSyncDays: Number(env('EMAIL_FIRST_SYNC_DAYS', 3)),   // how far back to read on the first sync
  firstSyncMax: Number(env('EMAIL_FIRST_SYNC_MAX', 25)),
};
