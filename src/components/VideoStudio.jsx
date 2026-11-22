// Remy (Multimedia Creator): add photos and clips, describe the video, and Remy plans it:
// concept, script, shot list, which tool to use (HeyGen, Runway, CapCut…) and a ready-to-paste prompt.
// With the backend, the AI you picked on AI connections answers (and sees the photos if it can read images).
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { Icon } from './ui.jsx';
import { Bubble } from './BetLines.jsx';
import { fmtDuration, readClip, shrinkImage } from './media.js';

const MAX_UPLOADS = 12;
const goTab = (tab) => { window.location.hash = `#/member/remy?tab=${encodeURIComponent(tab)}`; };

/** Upload names the chat and the AI use: Photo 1, Photo 2, Clip 1… */
export const labelUploads = (uploads) => {
  let p = 0, c = 0;
  return uploads.map((u) => ({ ...u, label: u.kind === 'clip' ? `Clip ${++c}` : `Photo ${++p}` }));
};

// Sample mode: a plan built from the description, without an AI.
function samplePlan(text, uploads) {
  const t = text.toLowerCase();
  const secs = Number(t.match(/(\d+)\s*(?:s\b|sec|second)/)?.[1]) || (Number(t.match(/(\d+)\s*min/)?.[1]) * 60) || 30;
  const format = /youtube(?! shorts)|landscape|16:9|website/.test(t) ? '16:9 landscape (YouTube, website)' : /square|1:1|feed post/.test(t) ? '1:1 square (feed posts)' : '9:16 vertical (Reels, TikTok, Shorts)';
  const avatar = /avatar|talking|spokes|presenter|someone talking|explain/.test(t);
  const generate = /animate|generate|cinematic|ai video|make it move|b-roll/.test(t);
  const tool = avatar ? 'HeyGen (a talking avatar reads your script)' : generate ? 'Runway or Kling (turns your photos into moving shots), then CapCut to cut it together' : 'CapCut (cuts your photos and clips together with music and captions)';
  const shots = uploads.length ? uploads : [{ label: 'Shot 1' }, { label: 'Shot 2' }, { label: 'Shot 3' }];
  const per = Math.max(2, Math.round((secs - 3) / shots.length));
  let at = 3;
  const concept = text.split(/[.!?\n]/)[0].trim();
  return [
    `Concept: ${concept}.`,
    `Length and format: about ${secs} seconds, ${format}.`,
    '',
    'Script / voiceover:',
    `0:00–0:03  Hook: “[One line that makes people stop scrolling]”`,
    `0:03–${fmtDuration(Math.max(4, secs - 5))}  What it is and why it matters, in 2–3 short lines. [Fill in your offer, price or date]`,
    `${fmtDuration(Math.max(4, secs - 5))}–${fmtDuration(secs)}  Call to action: “[Book now / Visit us / Link in bio]”`,
    '',
    'Shot list:',
    ...shots.map((s, i) => { const from = at; at += per; return `${i + 1}. ${s.label}${s.kind === 'clip' ? ` (${fmtDuration(s.duration)})` : ''}: ${from}s–${at}s, ${i % 2 ? 'slow pan' : 'slow zoom in'}${i === 0 ? ', title text on screen' : ''}`; }),
    '',
    `Tool: ${tool}.`,
    '',
    `Prompt to paste: “${avatar ? `Friendly presenter, plain studio background, reads this script warmly: [script]` : `${concept}. ${format.split(' ')[0]} video, ${secs} seconds, smooth camera motion, bright natural light, upbeat, brand colors [your colors]`}”`,
    '',
    'Nothing is published or uses paid credits until you OK it.',
  ].join('\n');
}

export default function VideoStudio() {
  const { state, actions } = useStore();
  const { uploads: raw, msgs } = state.studio;
  const uploads = labelUploads(raw);
  const live = !api.usingMockData;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef(null);
  const end = useRef(null);
  const set = actions.setStudio;
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);

  const add = async (files) => {
    setErr('');
    const list = [...files];
    const ok = list.filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (ok.length < list.length) setErr('Only photos and videos can be added.');
    const room = MAX_UPLOADS - raw.length;
    if (ok.length > room) setErr(`Up to ${MAX_UPLOADS} photos and clips. The first ${room} were added.`);
    setAdding(true);
    const out = [];
    for (const f of ok.slice(0, Math.max(0, room))) {
      try { out.push(f.type.startsWith('video/') ? { kind: 'clip', ...(await readClip(f)) } : { kind: 'photo', ...(await shrinkImage(f)) }); } catch (e) { setErr(e.message); }
    }
    setAdding(false);
    set((s) => ({ uploads: [...s.uploads, ...out] }));
  };
  const remove = (id) => set((s) => {
    const u = s.uploads.find((x) => x.id === id);
    if (u?.url) URL.revokeObjectURL(u.url);
    return { uploads: s.uploads.filter((x) => x.id !== id) };
  });

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    const history = [...msgs, { role: 'user', content: q, attached: uploads.map((u) => u.label) }];
    set({ msgs: history });
    setBusy(true);
    try {
      let reply;
      if (live) {
        const context = uploads.map((u) => (u.kind === 'clip'
          ? `${u.label}: ${u.name}, ${fmtDuration(u.duration)}, ${u.width}×${u.height} (one still frame attached)`
          : `${u.label}: ${u.name}, ${u.width}×${u.height}`)).join('\n') || 'No uploads yet.';
        const images = uploads.slice(0, 4).map((u) => (u.kind === 'clip' ? u.thumb : u.src));
        const messages = history.filter((m) => m.role !== 'error').slice(-10).map((m, i, all) => ({ role: m.role, content: m.content, ...(i === all.length - 1 ? { images } : {}) }));
        const r = await api.aiChat({ role: 'video', context, messages });
        reply = { role: 'assistant', content: r.text, by: r.by };
      } else {
        await new Promise((r) => setTimeout(r, 500));
        reply = { role: 'assistant', content: samplePlan(q, uploads), sample: true };
      }
      set((s) => ({ msgs: [...s.msgs, { ...reply, request: q }] }));
    } catch (x) {
      set((s) => ({ msgs: [...s.msgs, { role: 'error', content: x.message }] }));
    } finally { setBusy(false); }
  };

  const toTasks = (m) => {
    actions.addTasks([{ memberId: 'remy', title: `Make the video: ${m.request.slice(0, 80)}`, source: 'you' }]);
    set((s) => ({ msgs: s.msgs.map((x) => (x === m ? { ...x, queued: true } : x)) }));
  };
  const copy = async (m) => { try { await navigator.clipboard.writeText(m.content); } catch { window.prompt('Copy the plan:', m.content); } };

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <section aria-labelledby="up-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="up-h" className="h2">Your photos and clips</h2>
            <span className="small muted">Add what Remy should use. They stay in this window{live ? ' and are only sent to the AI you picked when you ask Remy something' : ''}.</span>
          </div>
          <span className="tiny muted">{raw.length}/{MAX_UPLOADS}</span>
        </div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '12px' }}>
          <div role="button" tabIndex={0} aria-label="Add photos or videos: drop them here or press to choose"
            onClick={() => input.current?.click()}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
            className="inline" style={{ gap: 12, justifyContent: 'center', padding: '18px 16px', borderRadius: 12, cursor: 'pointer',
              border: `2px dashed ${over ? 'var(--accent)' : 'var(--border-strong)'}`, background: over ? 'var(--accent-soft)' : 'var(--bg)' }}>
            <Icon name="upload" size={22} color="var(--accent)" />
            <span className="small"><strong>{adding ? 'Adding…' : 'Drop photos or videos here, or click to choose'}</strong><span className="muted"> · JPG, PNG, MP4, MOV, WebM</span></span>
            <input ref={input} type="file" accept="image/*,video/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          </div>
          {err && <span role="alert" className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
          {uploads.length > 0 && (
            <ul className="inline" style={{ gap: 12, listStyle: 'none', margin: 0, padding: 0, alignItems: 'flex-start' }} aria-label="Photos and clips added">
              {uploads.map((u) => (
                <li key={u.id} className="stack" style={{ '--gap': '4px', width: 120 }}>
                  <div style={{ position: 'relative' }}>
                    {u.kind === 'clip'
                      ? <video src={u.url} poster={u.thumb} muted controls style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 10, background: '#000', display: 'block' }} aria-label={u.name} />
                      : <img src={u.src} alt={u.name} style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--border)', display: 'block' }} />}
                    <button type="button" aria-label={`Remove ${u.label}`} onClick={() => remove(u.id)}
                      style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: 999, border: 0, background: 'rgba(0,0,0,.6)', color: '#fff', display: 'grid', placeItems: 'center', cursor: 'pointer' }}>
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                  <span className="tiny"><strong>{u.label}</strong>{u.kind === 'clip' && <span className="muted"> · {fmtDuration(u.duration)}</span>}</span>
                  <button type="button" className="btn btn-sm" style={{ minHeight: 30 }}
                    onClick={() => { actions.openInEditor({ src: u.kind === 'clip' ? u.thumb : u.src, name: u.kind === 'clip' ? `${u.name} (frame)` : u.name }); goTab('Image editor'); }}>
                    Edit image
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="sc-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="sc-h" className="h2">Tell Remy what you want</h2>
            <span className="small muted">Describe the video: what it’s for, how long, where it goes. Remy plans it and picks the right tool.</span>
          </div>
        </div>
        <div className="stack" style={{ padding: '16px 24px', '--gap': '12px', maxHeight: 560, overflowY: 'auto' }} aria-live="polite">
          {!msgs.length && <span className="small muted">For example: “A 30-second Instagram reel for our fall special using these photos, upbeat, ends with ‘Book this week’.” Or: “A talking avatar welcoming new clients to our website.”</span>}
          {msgs.map((m, i) => (
            <Bubble key={i} m={m.attached?.length ? { ...m, content: `${m.content}\n\n📎 ${m.attached.join(', ')}` } : m} who="Remy">
              {m.role === 'assistant' && (
                <div className="inline" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-sm" onClick={() => toTasks(m)} disabled={m.queued}>{m.queued ? 'In Remy’s task queue' : 'Add to Remy’s tasks'}</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => copy(m)}>Copy plan</button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => goTab('Site tabs')}>Open the video tools</button>
                </div>
              )}
            </Bubble>
          ))}
          {busy && <span className="small muted">Remy is planning…</span>}
          <div ref={end} />
        </div>
        <form onSubmit={send} className="stack" style={{ gap: 8, padding: '12px 24px 18px' }}>
          <textarea className="textarea" rows={3} aria-label="Describe the video" placeholder="Describe the video you want…" value={text} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) send(e); }} />
          <div className="inline between">
            <span className="tiny muted">{uploads.length ? `Remy will use ${uploads.map((u) => u.label).join(', ')}.` : 'No photos or clips added yet: Remy will plan the shots for you.'}</span>
            <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Send to Remy</button>
          </div>
        </form>
      </section>
    </div>
  );
}
