// AI connections: the business plugs in its own key for Claude, ChatGPT, Grok, Kimi, Qwen, DeepSeek or GLM,
// or points at an AI running on its own computer (llama-server / Bonsai, Ollama, LM Studio).
// One of them is picked as "the team's brain"; with none picked, Bonsai (config.bonsaiUrl) is used.
// Keys are stored encrypted (secrets.js) and never sent back to the browser.
import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { db } from './db.js';
import { HttpError } from './auth.js';
import { seal, unseal } from './secrets.js';

export const PROVIDERS = [
  { id: 'claude', name: 'Claude', company: 'Anthropic', kind: 'anthropic', defaultModel: 'claude-opus-5-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
  { id: 'openai', name: 'ChatGPT', company: 'OpenAI', baseUrl: 'https://api.openai.com/v1', keyUrl: 'https://platform.openai.com/api-keys' },
  { id: 'grok', name: 'Grok', company: 'xAI', baseUrl: 'https://api.x.ai/v1', keyUrl: 'https://console.x.ai/' },
  { id: 'kimi', name: 'Kimi', company: 'Moonshot AI', baseUrl: 'https://api.moonshot.ai/v1', keyUrl: 'https://platform.moonshot.ai/console/api-keys' },
  { id: 'qwen', name: 'Qwen', company: 'Alibaba Cloud', baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', keyUrl: 'https://modelstudio.console.alibabacloud.com/' },
  { id: 'deepseek', name: 'DeepSeek', company: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', keyUrl: 'https://platform.deepseek.com/api_keys' },
  { id: 'glm', name: 'GLM', company: 'Z.ai (Zhipu)', baseUrl: 'https://api.z.ai/api/paas/v4', keyUrl: 'https://z.ai/manage-apikey/apikey-list' },
  { id: 'local', name: 'Local AI', company: 'Runs on your computer', local: true, baseUrl: 'http://127.0.0.1:8082/v1' },
];
const providerById = (id) => PROVIDERS.find((p) => p.id === id);

// Claude models that take the server-side refusal fallback, and the ones that take output_config.effort
const CLAUDE_FALLBACK = ['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'];
const CLAUDE_EFFORT = /^claude-(opus-(5|4-[678])|sonnet-(5|4-6)|fable|mythos|haiku-5)/;

const clean = (s, n) => String(s ?? '').trim().slice(0, n);
const errText = (e) => String(e?.message || e).replace(/\s+/g, ' ').slice(0, 240);

function baseUrlFor(p, conn) {
  if (!p.local) return p.baseUrl;
  const url = conn?.baseUrl || p.baseUrl;
  return url.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
}

/** What the browser sees: never the key. */
export async function listConnections(businessId) {
  const [rows, biz] = await Promise.all([db.aiConnections.find({ businessId }).toArray(), db.businesses.findOne({ _id: businessId })]);
  return {
    brain: biz?.aiBrain || 'bonsai',
    connections: PROVIDERS.map((p) => {
      const c = rows.find((r) => r.provider === p.id);
      return {
        id: p.id, connected: !!c, hasKey: !!c?.secret, model: c?.model || p.defaultModel || '', models: c?.models || [],
        baseUrl: p.local ? (c?.baseUrl || p.baseUrl) : undefined, status: c?.status || null, error: c?.error || null,
        checked: c?.checkedAt || null,
      };
    }),
  };
}

/** Check a key (or a local address) by listing the models it can use. Returns model ids. */
async function listModels(p, key, baseUrl) {
  if (p.kind === 'anthropic') {
    const client = new Anthropic({ apiKey: key, maxRetries: 1, timeout: 20_000 });
    const ids = [];
    try {
      for await (const m of client.models.list({ limit: 100 })) { ids.push(m.id); if (ids.length >= 100) break; }
    } catch (e) {
      if (e instanceof Anthropic.AuthenticationError) throw new HttpError(400, 'Anthropic refused that key. Check you copied all of it.');
      if (e instanceof Anthropic.PermissionDeniedError) throw new HttpError(400, 'That key can’t list models (permission denied).');
      if (e instanceof Anthropic.APIConnectionError) throw new HttpError(502, 'Couldn’t reach Anthropic. Check this computer’s internet connection.');
      if (e instanceof Anthropic.APIError) throw new HttpError(502, `Anthropic answered ${e.status}: ${errText(e)}`);
      throw e;
    }
    return ids;
  }
  let res;
  try {
    res = await fetch(`${baseUrl}/models`, { headers: key ? { Authorization: `Bearer ${key}` } : {}, signal: AbortSignal.timeout(p.local ? 5000 : 20_000) });
  } catch {
    throw new HttpError(502, p.local ? `Nothing answered at ${baseUrl}. Is your local AI running?` : `Couldn’t reach ${p.name}. Check this computer’s internet connection.`);
  }
  if (res.status === 401 || res.status === 403) throw new HttpError(400, `${p.name} refused that key. Check you copied all of it.`);
  if (!res.ok) throw new HttpError(502, `${p.name} answered ${res.status} when checking the key.`);
  const data = await res.json().catch(() => ({}));
  return (data.data || data.models || []).map((m) => m.id || m.name).filter(Boolean).slice(0, 200);
}

/** Save (and test) a connection. body: { apiKey?, baseUrl?, model? } */
export async function saveConnection(businessId, providerId, body, who) {
  const p = providerById(providerId);
  if (!p) throw new HttpError(404, 'Unknown AI.');
  const existing = await db.aiConnections.findOne({ businessId, provider: p.id });
  const newKey = clean(body.apiKey, 400).replace(/\s+/g, '');
  const key = newKey || (existing?.secret ? unseal(existing.secret) : '');
  if (!p.local && !key) throw new HttpError(400, `Paste your ${p.name} API key.`);
  let baseUrl;
  if (p.local) {
    baseUrl = clean(body.baseUrl || existing?.baseUrl || p.baseUrl, 300).replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
    if (!/^https?:\/\/[^\s/]+/i.test(baseUrl)) throw new HttpError(400, 'Enter the address, like http://127.0.0.1:11434/v1');
  }
  const models = await listModels(p, key, p.local ? baseUrl : p.baseUrl);
  let model = clean(body.model, 120) || existing?.model || p.defaultModel || '';
  if (!model || (models.length && !models.includes(model) && !body.model)) model = p.defaultModel && models.includes(p.defaultModel) ? p.defaultModel : (models[0] || model);
  const doc = {
    businessId, provider: p.id, model, models, status: 'ok', error: null, checkedAt: new Date(),
    ...(p.local ? { baseUrl } : {}),
    ...(key ? { secret: seal(key) } : { secret: null }),
  };
  await db.aiConnections.updateOne({ businessId, provider: p.id }, { $set: doc }, { upsert: true });
  await db.audit.insertOne({ businessId, who, what: `Connected ${p.name}`, details: { model }, at: new Date() }).catch(() => {});
  return { ok: true, model, models };
}

export async function removeConnection(businessId, providerId, who) {
  const p = providerById(providerId);
  if (!p) throw new HttpError(404, 'Unknown AI.');
  await db.aiConnections.deleteOne({ businessId, provider: p.id });
  await db.businesses.updateOne({ _id: businessId, aiBrain: p.id }, { $set: { aiBrain: 'bonsai' } });
  await db.audit.insertOne({ businessId, who, what: `Disconnected ${p.name}`, at: new Date() }).catch(() => {});
  return { ok: true };
}

export async function setBrain(businessId, providerId, who) {
  if (providerId !== 'bonsai') {
    if (!providerById(providerId)) throw new HttpError(404, 'Unknown AI.');
    if (!await db.aiConnections.findOne({ businessId, provider: providerId })) throw new HttpError(400, 'Connect it first.');
  }
  await db.businesses.updateOne({ _id: businessId }, { $set: { aiBrain: providerId } });
  await db.audit.insertOne({ businessId, who, what: `Made ${providerId === 'bonsai' ? 'Bonsai' : providerById(providerId).name} the team’s brain`, at: new Date() }).catch(() => {});
  return { ok: true, brain: providerId };
}

/** The key for one provider (used by the image editor, which needs OpenAI's image model). */
export async function connectionFor(businessId, providerId) {
  const c = await db.aiConnections.findOne({ businessId, provider: providerId });
  return c ? { ...c, key: c.secret ? unseal(c.secret) : '' } : null;
}

// ---------------------------------------------------------------- chatting
// messages: [{ role: 'user' | 'assistant', content: string, images?: [dataUrl] }]
async function chatOpenAI(p, conn, { system, messages, maxTokens }) {
  const base = baseUrlFor(p, conn);
  const body = {
    model: conn.model,
    messages: [
      ...(system ? [{ role: 'system', content: system }] : []),
      ...messages.map((m) => (m.images?.length && m.role === 'user'
        ? { role: 'user', content: [{ type: 'text', text: m.content }, ...m.images.map((url) => ({ type: 'image_url', image_url: { url } }))] }
        : { role: m.role, content: m.content })),
    ],
    // OpenAI's newer models only take max_completion_tokens; the others take max_tokens
    ...(p.id === 'openai' ? { max_completion_tokens: maxTokens } : { max_tokens: maxTokens }),
  };
  let res;
  try {
    res = await fetch(`${base}/chat/completions`, {
      method: 'POST', signal: AbortSignal.timeout(180_000),
      headers: { 'Content-Type': 'application/json', ...(conn.key ? { Authorization: `Bearer ${conn.key}` } : {}) },
      body: JSON.stringify(body),
    });
  } catch { throw new HttpError(502, `Couldn’t reach ${p.name}.`); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 || res.status === 403) throw new HttpError(502, `${p.name} refused the saved key. Update it on AI connections.`);
  if (!res.ok) throw new HttpError(502, `${p.name} answered ${res.status}: ${errText(data.error?.message || data.error || '')}`);
  return String(data.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

async function chatClaude(conn, { system, messages, maxTokens }) {
  const client = new Anthropic({ apiKey: conn.key, timeout: 180_000 });
  const params = {
    model: conn.model,
    max_tokens: maxTokens,
    ...(system ? { system } : {}),
    ...(CLAUDE_EFFORT.test(conn.model) ? { output_config: { effort: 'medium' } } : {}),
    messages: messages.map((m) => (m.images?.length && m.role === 'user'
      ? { role: 'user', content: [...m.images.map(imageBlock).filter(Boolean), { type: 'text', text: m.content }] }
      : { role: m.role, content: m.content })),
  };
  let res;
  try {
    // On the newest models, a declined request is retried on the fallback model Anthropic picks.
    res = CLAUDE_FALLBACK.includes(conn.model)
      ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : await client.messages.create(params);
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new HttpError(502, 'Anthropic refused the saved key. Update it on AI connections.');
    if (e instanceof Anthropic.RateLimitError) throw new HttpError(429, 'Claude is busy for this key right now (rate limit). Try again in a minute.');
    if (e instanceof Anthropic.APIConnectionError) throw new HttpError(502, 'Couldn’t reach Anthropic.');
    if (e instanceof Anthropic.APIError) throw new HttpError(502, `Claude answered ${e.status}: ${errText(e)}`);
    throw e;
  }
  if (res.stop_reason === 'refusal') throw new HttpError(422, 'Claude declined to answer that one.');
  return res.content.filter((b) => b.type === 'text').map((b) => b.text).join('').trim();
}

function imageBlock(dataUrl) {
  const m = String(dataUrl).match(/^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/=]+)$/);
  return m ? { type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } } : null;
}

async function chatBonsai({ system, messages, maxTokens }) {
  let res;
  try {
    res = await fetch(config.bonsaiUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({ model: config.bonsaiModel, max_tokens: maxTokens, cache_prompt: true, chat_template_kwargs: { enable_thinking: false },
        messages: [...(system ? [{ role: 'system', content: system }] : []), ...messages.map((m) => ({ role: m.role, content: m.content }))] }),
    });
  } catch { throw new HttpError(503, 'Bonsai (your local AI) isn’t running. Start it, or connect another AI on AI connections.'); }
  if (!res.ok) throw new HttpError(503, `Bonsai answered ${res.status}.`);
  const data = await res.json();
  return String(data.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}

/** Which AI the business uses: { id, name } */
export async function brainOf(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  const id = biz?.aiBrain && biz.aiBrain !== 'bonsai' ? biz.aiBrain : 'bonsai';
  if (id === 'bonsai') return { id, name: 'Bonsai' };
  const conn = await connectionFor(businessId, id);
  return conn ? { id, name: providerById(id).name, conn } : { id: 'bonsai', name: 'Bonsai' };
}

/** Ask the business's brain. Returns { text, by }. */
export async function chat(businessId, { system = '', messages, maxTokens = 1500 }) {
  const brain = await brainOf(businessId);
  const msgs = messages.filter((m) => m && ['user', 'assistant'].includes(m.role) && String(m.content || '').trim()).slice(-20)
    .map((m) => ({ role: m.role, content: clean(m.content, 8000), images: (m.images || []).slice(0, 4) }));
  if (!msgs.length || msgs[msgs.length - 1].role !== 'user') throw new HttpError(400, 'Say something first.');
  let text;
  if (brain.id === 'bonsai') text = await chatBonsai({ system, messages: msgs, maxTokens });
  else if (brain.id === 'claude') text = await chatClaude(brain.conn, { system, messages: msgs, maxTokens });
  else text = await chatOpenAI(providerById(brain.id), brain.conn, { system, messages: msgs, maxTokens });
  return { text, by: brain.name };
}

/** For bonsai.js: use the business's chosen brain when it isn't Bonsai. Returns null to mean "use Bonsai". */
export async function brainAsk(businessId, openAiStyleMessages, maxTokens) {
  const brain = await brainOf(businessId);
  if (brain.id === 'bonsai') return null;
  const system = openAiStyleMessages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const messages = openAiStyleMessages.filter((m) => m.role !== 'system');
  return (await chat(businessId, { system, messages, maxTokens })).text;
}
