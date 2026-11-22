// AI media studios for Remy. Each is its own tab. What's real today vs. what needs a generator connected:
//   Text Studio   — writes captions/scripts/hashtags with your local brain (Bonsai). WORKS now.
//   Audio Studio  — voiceover from text with the local voice engine, and audio trim. WORKS now.
//   Image Studio  — text→image / image→image via OpenAI's image model. WORKS if OpenAI is connected.
//   3D Studio     — a working 3D viewer (drop in a .glb); text→3D / image→3D needs a 3D generator.
//   Video Studio  — text→video / video→video; needs a video generator (Runway/Pika/Kling or local).
//   Animation     — a Rive player for VTuber/animation files; full rigging/avatar tools are next.
import { useEffect, useRef, useState } from 'react';
import { PageHeader, Icon } from './ui.jsx';
import { aiChat, generateImage, imageToImage, generatorStatus, speakUrl } from '../api/client.js';

const download = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
const fileToDataUrl = (file) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); });
function loadScript(src, moduleType) { return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement('script'); if (moduleType) s.type = 'module'; s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

const Shell = ({ title, sub, children }) => (<><PageHeader title={title} sub={sub} />{children}</>);
const Result = ({ children }) => <div className="card card-pad" style={{ marginTop: 4 }}>{children}</div>;
const Busy = ({ label }) => <span className="inline" style={{ gap: 8 }}><span className="spinner" />{label}</span>;

// ======================================================= TEXT STUDIO (Bonsai — works now)
const TEXT_TASKS = [
  ['caption', 'Caption', 'Write a short, punchy social caption for:'],
  ['hashtags', 'Hashtags', 'Give 12 relevant, popular hashtags (space-separated, no explanation) for:'],
  ['script', 'Short script', 'Write a 20–30 second video script (spoken lines only) about:'],
  ['rewrite', 'Rewrite', 'Rewrite this to be clearer and more engaging, keep it short:'],
  ['ideas', 'Post ideas', 'Give 5 short content ideas (one line each) about:'],
];
export function TextStudio() {
  const [task, setTask] = useState('caption');
  const [input, setInput] = useState('');
  const [out, setOut] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    if (!input.trim()) return; setBusy(true); setErr(''); setOut('');
    try {
      const prompt = `${TEXT_TASKS.find((t) => t[0] === task)[2]}\n\n"${input.trim()}"`;
      const r = await aiChat({ role: 'video', messages: [{ role: 'user', content: prompt }] });
      setOut((r.text || '').trim());
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Text Studio" sub="Write captions, hashtags, scripts and ideas with your local AI. Nothing leaves this computer.">
      <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>{TEXT_TASKS.map(([v, l]) => <button key={v} type="button" className="chip chip-sm" aria-pressed={task === v} onClick={() => setTask(v)}>{l}</button>)}</div>
      <textarea className="textarea" rows={3} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Your topic, product, or the text to work on…" style={{ minHeight: 70 }} />
      <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={run}>{busy ? <Busy label="Writing…" /> : 'Generate'}</button>
      {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      {out && <Result><div className="small" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{out}</div>
        <button type="button" className="btn btn-xs" style={{ marginTop: 10 }} onClick={() => navigator.clipboard?.writeText(out)}>Copy</button></Result>}
    </Shell>
  );
}

// ======================================================= IMAGE STUDIO (OpenAI image model)
export function ImageStudio() {
  const [mode, setMode] = useState('text');       // text | image
  const [prompt, setPrompt] = useState('');
  const [srcImg, setSrcImg] = useState(null);     // dataUrl for img2img
  const [size, setSize] = useState('1024x1024');
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [status, setStatus] = useState(null);
  useEffect(() => { generatorStatus().then(setStatus).catch(() => {}); }, []);
  const run = async () => {
    setBusy(true); setErr(''); setOut(null);
    try {
      const r = mode === 'text' ? await generateImage({ prompt, size }) : await imageToImage({ image: srcImg, prompt, size: size === '1536x1024' || size === '1024x1536' ? size : '1024x1024' });
      setOut(r.image);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <Shell title="Image Studio" sub="Make an image from words, or change one you have. Uses the OpenAI image model.">
      {status && !status.image && <div className="small" style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}>{status.note || 'Connect ChatGPT (OpenAI) on AI connections to generate images.'}</div>}
      <div className="inline" style={{ gap: 6 }}>
        <button type="button" className="chip chip-sm" aria-pressed={mode === 'text'} onClick={() => setMode('text')}>Text → image</button>
        <button type="button" className="chip chip-sm" aria-pressed={mode === 'image'} onClick={() => setMode('image')}>Image → image</button>
      </div>
      {mode === 'image' && (srcImg ? <img src={srcImg} alt="" style={{ maxWidth: 220, borderRadius: 10 }} /> :
        <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Choose an image<input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={async (e) => e.target.files[0] && setSrcImg(await fileToDataUrl(e.target.files[0]))} /></label>)}
      <textarea className="textarea" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={mode === 'text' ? 'Describe the image you want…' : 'Describe how to change it…'} style={{ minHeight: 56 }} />
      <div className="inline" style={{ gap: 10 }}>
        <select className="select" value={size} onChange={(e) => setSize(e.target.value)} style={{ maxWidth: 170 }}><option value="1024x1024">Square</option><option value="1536x1024">Landscape</option><option value="1024x1536">Portrait</option></select>
        <button type="button" className="btn btn-primary btn-sm" disabled={busy || !prompt.trim() || (mode === 'image' && !srcImg)} onClick={run}>{busy ? <Busy label="Generating…" /> : 'Generate'}</button>
      </div>
      {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      {out && <Result><img src={out} alt="result" style={{ maxWidth: '100%', borderRadius: 10 }} /><div><button type="button" className="btn btn-xs" style={{ marginTop: 10 }} onClick={async () => download(await (await fetch(out)).blob(), 'image.png')}>Download</button></div></Result>}
    </Shell>
  );
}

// ======================================================= AUDIO STUDIO (local TTS + trim)
export function AudioStudio() {
  const [sub, setSub] = useState('voice');
  return (
    <Shell title="Audio Studio" sub="Turn text into a voiceover with the local voice engine, or trim an audio clip.">
      <div className="inline" style={{ gap: 6 }}>
        <button type="button" className="chip chip-sm" aria-pressed={sub === 'voice'} onClick={() => setSub('voice')}>Text → voiceover</button>
        <button type="button" className="chip chip-sm" aria-pressed={sub === 'trim'} onClick={() => setSub('trim')}>Trim audio</button>
      </div>
      {sub === 'voice' ? <Voiceover /> : <AudioTrim />}
    </Shell>
  );
}
function Voiceover() {
  const [text, setText] = useState('');
  const [voice, setVoice] = useState('ryan');
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => { if (!text.trim()) return; setBusy(true); setErr(''); try { setUrl(await speakUrl(text, voice)); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  return (<>
    <textarea className="textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Type what the voice should say…" style={{ minHeight: 70 }} />
    <div className="inline" style={{ gap: 10 }}>
      <input className="input" value={voice} onChange={(e) => setVoice(e.target.value)} placeholder="Voice (e.g. ryan)" style={{ maxWidth: 160, minHeight: 36 }} />
      <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={run}>{busy ? <Busy label="Speaking…" /> : 'Make voiceover'}</button>
    </div>
    {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
    {url && <Result><audio src={url} controls style={{ width: '100%' }} /><div><button type="button" className="btn btn-xs" style={{ marginTop: 10 }} onClick={async () => download(await (await fetch(url)).blob(), 'voiceover.wav')}>Download WAV</button></div></Result>}
  </>);
}
function encodeWav(buf, s, e) {
  const sr = buf.sampleRate, ch = buf.numberOfChannels, from = Math.floor(s * sr), to = Math.floor(e * sr), len = to - from;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const ws = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
  ws(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); ws(8, 'WAVE'); ws(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); ws(36, 'data'); out.setUint32(40, len * ch * 2, true);
  let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, buf.getChannelData(c)[from + i] || 0)); out.setInt16(o, v * 32767, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}
function AudioTrim() {
  const [buf, setBuf] = useState(null);
  const [dur, setDur] = useState(0);
  const [a, setA] = useState(0); const [b, setB] = useState(0);
  const [src, setSrc] = useState(null);
  const load = async (file) => { setSrc(URL.createObjectURL(file)); const ab = await file.arrayBuffer(); const ctx = new (window.AudioContext || window.webkitAudioContext)(); const d = await ctx.decodeAudioData(ab); setBuf(d); setDur(d.duration); setA(0); setB(d.duration); };
  return (<>
    {!buf ? <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Choose audio<input type="file" accept="audio/*" hidden onChange={(e) => e.target.files[0] && load(e.target.files[0])} /></label> : <>
      <audio src={src} controls style={{ width: '100%', maxWidth: 420 }} />
      <label className="stack" style={{ '--gap': '4px' }}><span className="small">Start: {a.toFixed(1)}s</span><input type="range" min="0" max={dur} step="0.1" value={a} onChange={(e) => setA(Math.min(+e.target.value, b))} /></label>
      <label className="stack" style={{ '--gap': '4px' }}><span className="small">End: {b.toFixed(1)}s</span><input type="range" min="0" max={dur} step="0.1" value={b} onChange={(e) => setB(Math.max(+e.target.value, a))} /></label>
      <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => download(encodeWav(buf, a, b), 'trimmed.wav')}>Export WAV ({(b - a).toFixed(1)}s)</button>
    </>}
  </>);
}

// ======================================================= 3D STUDIO (viewer works; generation needs a service)
export function ThreeDStudio() {
  const [sub, setSub] = useState('view');
  const [modelUrl, setModelUrl] = useState(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { loadScript('https://unpkg.com/@google/model-viewer@3.5.0/dist/model-viewer.min.js', true).then(() => setReady(true)).catch(() => setReady(false)); }, []);
  return (
    <Shell title="3D Studio" sub="View and spin a 3D model. Making 3D from text or a photo needs a 3D generator connected.">
      <div className="inline" style={{ gap: 6 }}>
        <button type="button" className="chip chip-sm" aria-pressed={sub === 'view'} onClick={() => setSub('view')}>3D viewer</button>
        <button type="button" className="chip chip-sm" aria-pressed={sub === 'gen'} onClick={() => setSub('gen')}>Text / image → 3D</button>
      </div>
      {sub === 'view' ? <>
        <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Choose a .glb / .gltf<input type="file" accept=".glb,.gltf,model/gltf-binary" hidden onChange={(e) => e.target.files[0] && setModelUrl(URL.createObjectURL(e.target.files[0]))} /></label>
        {!ready && <span className="tiny muted">Loading the 3D viewer…</span>}
        {ready && modelUrl && <div className="card" style={{ overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: `<model-viewer src="${modelUrl}" camera-controls auto-rotate shadow-intensity="1" style="width:100%;height:420px;background:#0e1016"></model-viewer>` }} />}
        {ready && !modelUrl && <span className="tiny muted">Pick a .glb file to view it here — drag to orbit, scroll to zoom.</span>}
      </> : (
        <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
          3D generation (text→3D, image→3D) needs a 3D model service — a local one or an API like Meshy, Tripo or Luma. It isn't connected yet. Tell me which you want and I'll wire it; the viewer above already shows whatever it produces.
        </div>
      )}
    </Shell>
  );
}

// ======================================================= VIDEO STUDIO (needs a video generator)
export function VideoStudioAI() {
  const [mode, setMode] = useState('text');
  const [prompt, setPrompt] = useState('');
  return (
    <Shell title="Video Studio" sub="Make a video from words, or restyle one you have. This is the generative side — it needs a video model connected.">
      <div className="inline" style={{ gap: 6 }}>
        <button type="button" className="chip chip-sm" aria-pressed={mode === 'text'} onClick={() => setMode('text')}>Text → video</button>
        <button type="button" className="chip chip-sm" aria-pressed={mode === 'video'} onClick={() => setMode('video')}>Video → video</button>
      </div>
      {mode === 'video' && <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Choose a video<input type="file" accept="video/*" hidden /></label>}
      <textarea className="textarea" rows={2} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the video…" style={{ minHeight: 56 }} />
      <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
        Video generation needs a model that doesn't fit on this computer's GPU, so it runs through a service (Runway, Pika, Kling, or a bigger local box). None is connected yet. Pick one and I'll wire it — then this button generates and the result drops into a post. For trimming and captioning a clip you already have, use <strong>Creator Studio → Video trim</strong>.
      </div>
      <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled>Generate (needs a generator)</button>
    </Shell>
  );
}

// ======================================================= ANIMATION STUDIO (Rive player + VTuber toolkit)
export function AnimationStudio() {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  const canvasRef = useRef(null);
  const riveRef = useRef(null);
  useEffect(() => { loadScript('https://unpkg.com/@rive-app/canvas@2.17.3').then(() => setReady(true)).catch(() => setErr('Could not load the Rive player.')); return () => { try { riveRef.current?.cleanup(); } catch { /* */ } }; }, []);
  const open = (file) => {
    if (!window.rive || !canvasRef.current) return;
    try { riveRef.current?.cleanup(); } catch { /* */ }
    riveRef.current = new window.rive.Rive({ src: URL.createObjectURL(file), canvas: canvasRef.current, autoplay: true, stateMachines: undefined,
      onLoad: () => { try { riveRef.current.resizeDrawingSurfaceToCanvas(); } catch { /* */ } } });
  };
  return (
    <Shell title="Animation Studio" sub="Play and preview animated characters (Rive). The full VTuber toolkit — rigging, Live2D, webcam face-tracking — is being built on top of this.">
      <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>Open a .riv animation<input type="file" accept=".riv" hidden onChange={(e) => e.target.files[0] && open(e.target.files[0])} /></label>
      {!ready && !err && <span className="tiny muted">Loading the animation player…</span>}
      {err && <span className="tiny" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      <div className="card" style={{ overflow: 'hidden', background: '#0e1016' }}><canvas ref={canvasRef} width={520} height={400} style={{ width: '100%', maxWidth: 520, display: 'block', margin: '0 auto' }} /></div>
      <div className="card card-pad stack" style={{ '--gap': '6px' }}>
        <strong className="small">What a VTuber needs (roadmap)</strong>
        <span className="tiny muted" style={{ lineHeight: 1.5 }}>Working now: play Rive (.riv) animations. Next, in order: webcam face &amp; hand tracking (MediaPipe) to drive an avatar live, Live2D model loader, a simple rigging/keyframe editor, lip-sync from the Audio Studio voiceover, and export to WebM/GIF. Tell me which to build first.</span>
      </div>
    </Shell>
  );
}
