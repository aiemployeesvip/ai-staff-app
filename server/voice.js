// Voice: speech-to-text (STT) and text-to-speech (TTS) through the local engines.
// Both run on this computer (OpenAI-compatible HTTP), so nothing audio leaves the machine.
import { config } from './config.js';
import { HttpError } from './auth.js';

/** Audio bytes -> text. `audio` is a Buffer; `filename` hints the format (e.g. "clip.webm"). */
export async function transcribe(audio, filename = 'clip.webm', mime = 'audio/webm') {
  const form = new FormData();
  form.append('file', new Blob([audio], { type: mime }), filename);
  form.append('model', config.sttModel);
  let res;
  try {
    res = await fetch(config.sttUrl, { method: 'POST', body: form, signal: AbortSignal.timeout(60_000) });
  } catch {
    throw new HttpError(502, 'The speech-to-text engine isn’t answering. Is it running on port 8084?');
  }
  if (!res.ok) throw new HttpError(502, `Speech-to-text failed (${res.status}).`);
  const data = await res.json().catch(() => ({}));
  return String(data.text || '').trim();
}

/** Text -> spoken audio (a WAV Buffer). */
export async function speak(text, voice) {
  const input = String(text || '').slice(0, 2000);
  if (!input) throw new HttpError(400, 'Nothing to say.');
  let res;
  try {
    res = await fetch(config.ttsUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({ model: config.ttsModel, input, voice: voice || config.ttsVoice, response_format: 'wav' }),
    });
  } catch {
    throw new HttpError(502, 'The text-to-speech engine isn’t answering. Is it running on port 8083?');
  }
  if (!res.ok) throw new HttpError(502, `Text-to-speech failed (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}

/** Are both engines reachable? (for the health check) */
export async function voiceStatus() {
  const ping = async (url) => {
    try { const r = await fetch(url.replace(/\/v1\/.*$/, '/health'), { signal: AbortSignal.timeout(3000) }); return r.ok; }
    catch { return false; }
  };
  const [stt, tts] = await Promise.all([ping(config.sttUrl), ping(config.ttsUrl)]);
  return { stt, tts };
}
