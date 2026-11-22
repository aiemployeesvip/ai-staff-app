// Creator Studio (Remy): CapCut/Canva-style tools that run in the browser (no server, no GPU), so the
// app stays light. Tools: Design (text, fonts, images, shapes → PNG), GIF maker (images → animated GIF),
// Animation sequencer (scenes → GIF/video), Video trim & caption (→ WebM). Exports download to the
// device and can be dropped into the Social media composer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { PageHeader, Icon } from './ui.jsx';

// ---- Fonts (Google Fonts, loaded once) ----
const FONTS = ['Inter', 'Space Grotesk', 'Poppins', 'Montserrat', 'Oswald', 'Bebas Neue', 'Anton', 'Lobster', 'Pacifico', 'Playfair Display', 'Roboto Slab', 'Caveat', 'Permanent Marker', 'Archivo Black'];
function useFonts() {
  useEffect(() => {
    const id = 'studio-fonts';
    if (document.getElementById(id)) return;
    const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?' + FONTS.map((f) => `family=${f.replace(/ /g, '+')}:wght@400;600;700;900`).join('&') + '&display=swap';
    document.head.appendChild(l);
  }, []);
}
const download = (blob, name) => { const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };

// ---- gif.js loaded from CDN; worker fetched and turned into a blob URL (cross-origin workers are blocked otherwise) ----
let gifReady = null;
function loadGif() {
  if (gifReady) return gifReady;
  gifReady = (async () => {
    if (!window.GIF) await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const w = await fetch('https://cdnjs.cloudflare.com/ajax/libs/gif.js/0.2.0/gif.worker.js').then((r) => r.text());
    return { GIF: window.GIF, workerUrl: URL.createObjectURL(new Blob([w], { type: 'application/javascript' })) };
  })();
  return gifReady;
}
async function framesToGif(frames, { width, height, delay, quality = 10, onProgress }) {
  const { GIF, workerUrl } = await loadGif();
  return new Promise((resolve, reject) => {
    const gif = new GIF({ workers: 2, quality, width, height, workerScript: workerUrl, repeat: 0 });
    for (const f of frames) gif.addFrame(f, { delay, copy: true });
    gif.on('progress', (p) => onProgress?.(p));
    gif.on('finished', resolve);
    gif.on('abort', () => reject(new Error('aborted')));
    try { gif.render(); } catch (e) { reject(e); }
  });
}

const TOOLS = [
  ['design', 'Design', 'star'],
  ['gif', 'GIF maker', 'play'],
  ['animate', 'Animation', 'megaphone'],
  ['video', 'Video trim', 'play'],
];

export default function CreatorStudio() {
  useFonts();
  const [tool, setTool] = useState('design');
  return (
    <>
      <PageHeader title="Creator Studio" sub="Make graphics, GIFs and short videos right here, then drop them into a post. Runs on your device — no GPU needed." />
      <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
        {TOOLS.map(([v, l]) => (
          <button key={v} type="button" className="chip" aria-pressed={tool === v} onClick={() => setTool(v)} style={{ padding: '7px 14px' }}>{l}</button>
        ))}
        <span className="chip" style={{ padding: '7px 14px', opacity: .5 }} title="Coming next">Audio editor · soon</span>
      </div>
      {tool === 'design' && <Design />}
      {tool === 'gif' && <GifMaker />}
      {tool === 'animate' && <Animator />}
      {tool === 'video' && <VideoTrim />}
    </>
  );
}

// ------------------------------------------------------------------ DESIGN
const SIZES = [['Square 1:1', 1080, 1080], ['Portrait 4:5', 1080, 1350], ['Story / Reel 9:16', 1080, 1920], ['Landscape 16:9', 1920, 1080]];
let eid = 0;
function Design() {
  const [size, setSize] = useState(SIZES[0]);
  const [, w, h] = size;
  const [bg, setBg] = useState('#111827');
  const [els, setEls] = useState([]);
  const [sel, setSel] = useState(null);
  const canvasRef = useRef(null);
  const imgCache = useRef({});
  const drag = useRef(null);
  const fit = Math.min(460 / w, 520 / h);
  const dispW = Math.round(w * fit), dispH = Math.round(h * fit);

  const measure = (el) => {
    const c = document.createElement('canvas').getContext('2d');
    c.font = `${el.weight} ${el.size}px "${el.font}"`;
    const lines = String(el.text || ' ').split('\n');
    el.w = Math.max(...lines.map((ln) => c.measureText(ln).width));
    el.h = lines.length * el.size * 1.25;
    return el;
  };
  const draw = (ctx, scale) => {
    ctx.save(); ctx.scale(scale, scale);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    for (const el of els) {
      if (el.type === 'text') {
        ctx.font = `${el.weight} ${el.size}px "${el.font}"`; ctx.fillStyle = el.color; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
        String(el.text).split('\n').forEach((ln, i) => ctx.fillText(ln, el.x, el.y + i * el.size * 1.25));
      } else if (el.type === 'rect') { ctx.fillStyle = el.fill; ctx.fillRect(el.x, el.y, el.w, el.h); }
      else if (el.type === 'ellipse') { ctx.fillStyle = el.fill; ctx.beginPath(); ctx.ellipse(el.x + el.w / 2, el.y + el.h / 2, el.w / 2, el.h / 2, 0, 0, 7); ctx.fill(); }
      else if (el.type === 'image') { const im = imgCache.current[el.id]; if (im) ctx.drawImage(im, el.x, el.y, el.w, el.h); }
      if (sel === el.id && scale === fit) { ctx.strokeStyle = '#3ddc97'; ctx.lineWidth = 2 / scale; ctx.strokeRect(el.x - 2 / scale, el.y - 2 / scale, el.w + 4 / scale, el.h + 4 / scale); }
    }
    ctx.restore();
  };
  useEffect(() => { const c = canvasRef.current; if (c) draw(c.getContext('2d'), fit); }); // redraw every render

  const add = (el) => { el.id = ++eid; if (el.type === 'text') measure(el); setEls((a) => [...a, el]); setSel(el.id); };
  const addText = () => add({ type: 'text', text: 'Your text', font: 'Poppins', size: Math.round(w / 12), weight: '700', color: '#ffffff', x: w * 0.1, y: h * 0.4 });
  const addShape = (t) => add({ type: t, fill: '#3ddc97', x: w * 0.3, y: h * 0.3, w: w * 0.4, h: w * 0.25 });
  const addImage = (file) => { const im = new Image(); im.onload = () => { const scale = (w * 0.6) / im.width; const el = { type: 'image', x: w * 0.2, y: h * 0.2, w: im.width * scale, h: im.height * scale }; el.id = ++eid; imgCache.current[el.id] = im; setEls((a) => [...a, el]); setSel(el.id); }; im.src = URL.createObjectURL(file); };
  const update = (id, patch) => setEls((a) => a.map((e) => (e.id === id ? (e.type === 'text' ? measure({ ...e, ...patch }) : { ...e, ...patch }) : e)));
  const remove = (id) => { setEls((a) => a.filter((e) => e.id !== id)); setSel(null); };
  const raise = (id, dir) => setEls((a) => { const i = a.findIndex((e) => e.id === id); const j = i + dir; if (j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b; });

  const pt = (e) => { const r = canvasRef.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / fit, y: (e.clientY - r.top) / fit }; };
  const down = (e) => { const p = pt(e); const hit = [...els].reverse().find((el) => p.x >= el.x && p.x <= el.x + el.w && p.y >= el.y && p.y <= el.y + el.h); setSel(hit?.id ?? null); if (hit) drag.current = { id: hit.id, dx: p.x - hit.x, dy: p.y - hit.y }; };
  const move = (e) => { if (!drag.current) return; const p = pt(e); update(drag.current.id, { x: p.x - drag.current.dx, y: p.y - drag.current.dy }); };
  const up = () => { drag.current = null; };

  const exportPng = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), 1); c.toBlob((b) => download(b, `design-${w}x${h}.png`), 'image/png'); };
  const selEl = els.find((e) => e.id === sel);

  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <div className="col" style={{ flex: '0 0 auto', alignItems: 'center', gap: 12 }}>
        <canvas ref={canvasRef} width={dispW} height={dispH} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
          style={{ borderRadius: 12, boxShadow: '0 4px 24px rgba(0,0,0,.4)', touchAction: 'none', cursor: 'move', maxWidth: '100%' }} />
        <button type="button" className="btn btn-primary btn-sm" onClick={exportPng}>Download PNG</button>
      </div>
      <div className="col" style={{ flex: '1 1 280px', gap: 14 }}>
        <div className="card card-pad stack" style={{ '--gap': '10px' }}>
          <span className="tiny" style={{ fontWeight: 700 }}>Canvas</span>
          <select className="select" value={size[0]} onChange={(e) => setSize(SIZES.find((s) => s[0] === e.target.value))}>{SIZES.map((s) => <option key={s[0]}>{s[0]}</option>)}</select>
          <label className="inline between"><span className="small">Background</span><input type="color" value={bg} onChange={(e) => setBg(e.target.value)} /></label>
          <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={addText}>+ Text</button>
            <button type="button" className="btn btn-sm" onClick={() => addShape('rect')}>+ Box</button>
            <button type="button" className="btn btn-sm" onClick={() => addShape('ellipse')}>+ Circle</button>
            <label className="btn btn-sm" style={{ cursor: 'pointer' }}>+ Image<input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && addImage(e.target.files[0])} /></label>
          </div>
        </div>
        {selEl && (
          <div className="card card-pad stack" style={{ '--gap': '10px' }}>
            <div className="inline between"><span className="tiny" style={{ fontWeight: 700 }}>Selected</span>
              <span className="inline" style={{ gap: 4 }}>
                <button type="button" className="btn btn-xs" onClick={() => raise(selEl.id, 1)} title="Forward">↑</button>
                <button type="button" className="btn btn-xs" onClick={() => raise(selEl.id, -1)} title="Back">↓</button>
                <button type="button" className="btn btn-xs" onClick={() => remove(selEl.id)}>Delete</button>
              </span>
            </div>
            {selEl.type === 'text' && <>
              <textarea className="textarea" rows={2} value={selEl.text} onChange={(e) => update(selEl.id, { text: e.target.value })} style={{ minHeight: 40 }} />
              <select className="select" value={selEl.font} onChange={(e) => update(selEl.id, { font: e.target.value })} style={{ fontFamily: selEl.font }}>{FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}</select>
              <label className="inline between"><span className="small">Size {selEl.size}</span><input type="range" min="12" max={Math.round(w / 3)} value={selEl.size} onChange={(e) => update(selEl.id, { size: +e.target.value })} /></label>
              <div className="inline between">
                <label className="inline" style={{ gap: 6 }}><span className="small">Color</span><input type="color" value={selEl.color} onChange={(e) => update(selEl.id, { color: e.target.value })} /></label>
                <label className="inline" style={{ gap: 6, cursor: 'pointer' }}><input type="checkbox" checked={selEl.weight === '900'} onChange={(e) => update(selEl.id, { weight: e.target.checked ? '900' : '700' })} /><span className="small">Bold</span></label>
              </div>
            </>}
            {(selEl.type === 'rect' || selEl.type === 'ellipse') && <>
              <label className="inline between"><span className="small">Fill</span><input type="color" value={selEl.fill} onChange={(e) => update(selEl.id, { fill: e.target.value })} /></label>
              <label className="inline between"><span className="small">Width</span><input type="range" min="20" max={w} value={selEl.w} onChange={(e) => update(selEl.id, { w: +e.target.value })} /></label>
              <label className="inline between"><span className="small">Height</span><input type="range" min="20" max={h} value={selEl.h} onChange={(e) => update(selEl.id, { h: +e.target.value })} /></label>
            </>}
            {selEl.type === 'image' && <label className="inline between"><span className="small">Size</span><input type="range" min="40" max={w} value={selEl.w} onChange={(e) => { const r = selEl.h / selEl.w; update(selEl.id, { w: +e.target.value, h: +e.target.value * r }); }} /></label>}
          </div>
        )}
        <span className="tiny muted">Drag items on the canvas to move them. Everything here stays on your device.</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ GIF MAKER
function GifMaker() {
  const [imgs, setImgs] = useState([]);   // {id,url}
  const [delay, setDelay] = useState(400);
  const [busy, setBusy] = useState(0);
  const [note, setNote] = useState(null);
  const add = (files) => setImgs((a) => [...a, ...[...files].map((f) => ({ id: ++eid, url: URL.createObjectURL(f) }))]);
  const move = (i, d) => setImgs((a) => { const j = i + d; if (j < 0 || j >= a.length) return a; const b = [...a]; [b[i], b[j]] = [b[j], b[i]]; return b; });
  const remove = (id) => setImgs((a) => a.filter((x) => x.id !== id));

  const make = async () => {
    if (imgs.length < 2) { setNote('Add at least two images.'); return; }
    setBusy(0.01); setNote(null);
    try {
      const loaded = await Promise.all(imgs.map((x) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = x.url; })));
      const W = 480, H = Math.round(W * (loaded[0].height / loaded[0].width));
      const frames = loaded.map((im) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const s = Math.min(W / im.width, H / im.height); g.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s); return c; });
      const blob = await framesToGif(frames, { width: W, height: H, delay, onProgress: setBusy });
      download(blob, 'animation.gif'); setBusy(0); setNote('Saved animation.gif');
    } catch (e) { setBusy(0); setNote('Could not make the GIF: ' + e.message); }
  };

  return (
    <div className="stack" style={{ '--gap': '14px' }}>
      <div className="card card-pad stack" style={{ '--gap': '10px' }}>
        <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>+ Add images<input type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} /></label>
        {imgs.length > 0 && <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
          {imgs.map((x, i) => (
            <div key={x.id} className="stack" style={{ '--gap': '4px', alignItems: 'center' }}>
              <img src={x.url} alt="" style={{ width: 88, height: 88, objectFit: 'cover', borderRadius: 8 }} />
              <span className="inline" style={{ gap: 2 }}>
                <button type="button" className="btn btn-xs" onClick={() => move(i, -1)}>←</button>
                <button type="button" className="btn btn-xs" onClick={() => remove(x.id)}>✕</button>
                <button type="button" className="btn btn-xs" onClick={() => move(i, 1)}>→</button>
              </span>
            </div>
          ))}
        </div>}
        <label className="inline between" style={{ maxWidth: 320 }}><span className="small">Speed: {delay} ms / frame</span><input type="range" min="80" max="1200" step="20" value={delay} onChange={(e) => setDelay(+e.target.value)} /></label>
        <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} disabled={busy > 0} onClick={make}>{busy > 0 ? `Rendering ${Math.round(busy * 100)}%` : 'Make GIF'}</button>
        {note && <span className="tiny muted">{note}</span>}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ ANIMATION SEQUENCER (scenes → GIF)
function Animator() {
  const [scenes, setScenes] = useState([{ id: ++eid, text: 'Scene one', bg: '#111827', color: '#ffffff', ms: 1200 }]);
  const [playing, setPlaying] = useState(false);
  const [cur, setCur] = useState(0);
  const [busy, setBusy] = useState(0);
  const [note, setNote] = useState(null);
  const W = 540, H = 540;
  const canvasRef = useRef(null);
  const timer = useRef(null);

  const paint = (sc, ctx) => { ctx.fillStyle = sc.bg; ctx.fillRect(0, 0, W, H); ctx.fillStyle = sc.color; ctx.font = '700 48px Poppins'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; sc.text.split('\n').forEach((ln, i, arr) => ctx.fillText(ln, W / 2, H / 2 + (i - (arr.length - 1) / 2) * 56)); };
  useEffect(() => { const c = canvasRef.current; if (c) paint(scenes[cur] || scenes[0], c.getContext('2d')); }, [scenes, cur]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const play = () => { if (playing) { setPlaying(false); clearTimeout(timer.current); return; } setPlaying(true); let i = 0; const step = () => { setCur(i); if (i >= scenes.length - 1) { setPlaying(false); return; } timer.current = setTimeout(() => { i++; step(); }, scenes[i].ms); }; step(); };
  const addScene = () => setScenes((a) => [...a, { id: ++eid, text: `Scene ${a.length + 1}`, bg: '#111827', color: '#ffffff', ms: 1200 }]);
  const upd = (id, patch) => setScenes((a) => a.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  const del = (id) => setScenes((a) => (a.length > 1 ? a.filter((s) => s.id !== id) : a));

  const exportGif = async () => {
    setBusy(0.01); setNote(null);
    try {
      const frames = scenes.map((sc) => { const c = document.createElement('canvas'); c.width = W; c.height = H; paint(sc, c.getContext('2d')); return { c, ms: sc.ms }; });
      const { GIF, workerUrl } = await loadGif();
      const gif = new GIF({ workers: 2, quality: 10, width: W, height: H, workerScript: workerUrl, repeat: 0 });
      frames.forEach((f) => gif.addFrame(f.c, { delay: f.ms, copy: true }));
      gif.on('progress', setBusy); gif.on('finished', (b) => { download(b, 'sequence.gif'); setBusy(0); setNote('Saved sequence.gif'); }); gif.render();
    } catch (e) { setBusy(0); setNote('Could not export: ' + e.message); }
  };

  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <div className="col" style={{ flex: '0 0 auto', alignItems: 'center', gap: 10 }}>
        <canvas ref={canvasRef} width={W} height={H} style={{ width: 300, height: 300, borderRadius: 12, boxShadow: '0 4px 24px rgba(0,0,0,.4)' }} />
        <div className="inline" style={{ gap: 8 }}>
          <button type="button" className="btn btn-sm" onClick={play}>{playing ? 'Stop' : 'Preview'}</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy > 0} onClick={exportGif}>{busy > 0 ? `Rendering ${Math.round(busy * 100)}%` : 'Export GIF'}</button>
        </div>
        {note && <span className="tiny muted">{note}</span>}
      </div>
      <div className="col" style={{ flex: '1 1 280px', gap: 10 }}>
        {scenes.map((s, i) => (
          <div key={s.id} className="card card-pad stack" style={{ '--gap': '8px', borderLeft: cur === i ? '3px solid var(--accent)' : '3px solid transparent' }}>
            <div className="inline between"><span className="tiny" style={{ fontWeight: 700 }}>Scene {i + 1}</span><button type="button" className="btn btn-xs" onClick={() => del(s.id)}>✕</button></div>
            <textarea className="textarea" rows={2} value={s.text} onChange={(e) => upd(s.id, { text: e.target.value })} style={{ minHeight: 40 }} />
            <div className="inline" style={{ gap: 10, flexWrap: 'wrap' }}>
              <label className="inline" style={{ gap: 4 }}><span className="tiny">BG</span><input type="color" value={s.bg} onChange={(e) => upd(s.id, { bg: e.target.value })} /></label>
              <label className="inline" style={{ gap: 4 }}><span className="tiny">Text</span><input type="color" value={s.color} onChange={(e) => upd(s.id, { color: e.target.value })} /></label>
              <label className="inline" style={{ gap: 4 }}><span className="tiny">{s.ms}ms</span><input type="range" min="300" max="4000" step="100" value={s.ms} onChange={(e) => upd(s.id, { ms: +e.target.value })} /></label>
            </div>
          </div>
        ))}
        <button type="button" className="btn btn-sm btn-dashed" onClick={addScene}>+ Add scene</button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ VIDEO TRIM & CAPTION (→ WebM)
function VideoTrim() {
  const [src, setSrc] = useState(null);
  const [dur, setDur] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const videoRef = useRef(null);

  const load = (file) => { setSrc(URL.createObjectURL(file)); setNote(null); };
  const onMeta = () => { const d = videoRef.current.duration; setDur(d); setStart(0); setEnd(d); };

  const exportClip = async () => {
    const v = videoRef.current; if (!v || end <= start) return;
    setBusy(true); setNote(null);
    try {
      const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; const ctx = c.getContext('2d');
      const cstream = c.captureStream(30);
      let audio = null;
      try { audio = v.captureStream?.().getAudioTracks?.()[0]; } catch { /* some files block it */ }
      if (audio) cstream.addTrack(audio);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const rec = new MediaRecorder(cstream, { mimeType: mime }); const chunks = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      const done = new Promise((r) => { rec.onstop = r; });
      v.currentTime = start; await new Promise((r) => { v.onseeked = r; });
      rec.start(); v.muted = false; await v.play();
      const tick = () => {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        if (caption) { ctx.font = `700 ${Math.round(c.width / 18)}px Poppins`; ctx.textAlign = 'center'; ctx.lineWidth = Math.max(2, c.width / 220); ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.fillStyle = '#fff'; const y = c.height - c.height * 0.08; ctx.strokeText(caption, c.width / 2, y); ctx.fillText(caption, c.width / 2, y); }
        if (v.currentTime < end && !v.paused) requestAnimationFrame(tick); else { v.pause(); rec.stop(); }
      };
      requestAnimationFrame(tick);
      await done;
      download(new Blob(chunks, { type: 'video/webm' }), 'clip.webm'); setNote('Saved clip.webm' + (audio ? '' : ' (no audio track was available from this file)'));
    } catch (e) { setNote('Could not export: ' + e.message); } finally { setBusy(false); }
  };

  return (
    <div className="stack" style={{ '--gap': '14px' }}>
      {!src ? (
        <label className="btn btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>+ Choose a video<input type="file" accept="video/*" hidden onChange={(e) => e.target.files[0] && load(e.target.files[0])} /></label>
      ) : (
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="col" style={{ flex: '0 0 auto' }}>
            <video ref={videoRef} src={src} onLoadedMetadata={onMeta} controls style={{ maxWidth: 420, borderRadius: 12 }} />
          </div>
          <div className="col card card-pad" style={{ flex: '1 1 260px', '--gap': '12px' }}>
            <label className="stack" style={{ '--gap': '4px' }}><span className="small">Start: {start.toFixed(1)}s</span><input type="range" min="0" max={dur} step="0.1" value={start} onChange={(e) => setStart(Math.min(+e.target.value, end))} /></label>
            <label className="stack" style={{ '--gap': '4px' }}><span className="small">End: {end.toFixed(1)}s</span><input type="range" min="0" max={dur} step="0.1" value={end} onChange={(e) => setEnd(Math.max(+e.target.value, start))} /></label>
            <label className="stack" style={{ '--gap': '4px' }}><span className="small">Caption (burned in)</span><input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Optional text on the video" /></label>
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={exportClip}>{busy ? 'Exporting… (plays once)' : `Export clip (${(end - start).toFixed(1)}s)`}</button>
            <span className="tiny muted">Export records in real time, so it takes about as long as the clip. Output is WebM.</span>
            {note && <span className="tiny muted">{note}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
