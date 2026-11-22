// Remy's Image editor: crop to each platform's shape, rotate, flip, adjust light and color, add text,
// then download it or send it to the Studio. "Image to image" asks OpenAI's image model to change the
// picture from a description (needs ChatGPT / OpenAI connected on AI connections). Everything else runs
// in this window: the photo isn't uploaded anywhere.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { Icon } from './ui.jsx';
import { shrinkImage } from './media.js';

export const SHAPES = [
  { id: 'original', label: 'Original', ratio: null },
  { id: '9:16', label: '9:16 Reels / TikTok', ratio: 9 / 16, out: [1080, 1920] },
  { id: '1:1', label: '1:1 Square', ratio: 1, out: [1080, 1080] },
  { id: '4:5', label: '4:5 Feed post', ratio: 4 / 5, out: [1080, 1350] },
  { id: '16:9', label: '16:9 YouTube', ratio: 16 / 9, out: [1920, 1080] },
];
const LOOKS = [
  { id: 'none', label: 'None', filter: '' },
  { id: 'warm', label: 'Warm', filter: 'sepia(25%) saturate(120%)' },
  { id: 'cool', label: 'Cool', filter: 'hue-rotate(-12deg) saturate(110%)' },
  { id: 'bw', label: 'Black & white', filter: 'grayscale(100%) contrast(110%)' },
  { id: 'vivid', label: 'Vivid', filter: 'saturate(150%) contrast(108%)' },
  { id: 'fade', label: 'Faded', filter: 'contrast(85%) brightness(108%) saturate(80%)' },
];
const START = { shape: 'original', zoom: 1, x: 0, y: 0, rotate: 0, flip: false, brightness: 100, contrast: 100, saturate: 100, blur: 0, look: 'none',
  text: '', textSize: 8, textColor: '#ffffff', textPos: 'bottom', textBar: true };

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Couldn’t open that image.')); i.src = src; });

/** Draw the edited image. Returns the canvas. */
export function render(img, s, canvas = document.createElement('canvas')) {
  // 1. rotate / flip the whole photo
  const turned = s.rotate % 180 !== 0;
  const rw = turned ? img.height : img.width, rh = turned ? img.width : img.height;
  const r = document.createElement('canvas'); r.width = rw; r.height = rh;
  const rg = r.getContext('2d');
  rg.translate(rw / 2, rh / 2); rg.rotate((s.rotate * Math.PI) / 180); if (s.flip) rg.scale(-1, 1);
  rg.drawImage(img, -img.width / 2, -img.height / 2);
  // 2. crop to the shape (zoom and move inside it)
  const shape = SHAPES.find((x) => x.id === s.shape) || SHAPES[0];
  const ratio = shape.ratio || rw / rh;
  let cw = Math.min(rw, rh * ratio), ch = cw / ratio;
  cw /= s.zoom; ch /= s.zoom;
  const cx = (rw - cw) / 2 * (1 + s.x), cy = (rh - ch) / 2 * (1 + s.y);
  const [ow, oh] = shape.out || (() => { const k = Math.min(1, 2048 / Math.max(cw, ch)); return [Math.round(cw * k), Math.round(ch * k)]; })();
  canvas.width = ow; canvas.height = oh;
  const g = canvas.getContext('2d');
  // 3. light and color
  const look = LOOKS.find((l) => l.id === s.look)?.filter || '';
  g.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturate}%)${s.blur ? ` blur(${s.blur}px)` : ''} ${look}`.trim();
  g.drawImage(r, cx, cy, cw, ch, 0, 0, ow, oh);
  g.filter = 'none';
  // 4. text
  if (s.text.trim()) {
    const size = Math.round(ow * s.textSize / 100);
    g.font = `700 ${size}px Inter, system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = wrap(g, s.text.trim(), ow * 0.88);
    const lh = size * 1.2, block = lines.length * lh;
    const top = s.textPos === 'top' ? oh * 0.08 : s.textPos === 'middle' ? (oh - block) / 2 : oh * 0.92 - block;
    if (s.textBar) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, top - size * 0.35, ow, block + size * 0.7); }
    g.fillStyle = s.textColor;
    if (!s.textBar) { g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = size / 4; }
    lines.forEach((ln, i) => g.fillText(ln, ow / 2, top + lh * i + lh / 2));
    g.shadowBlur = 0;
  }
  return canvas;
}
function wrap(g, text, max) {
  const out = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) {
      const t = line ? `${line} ${w}` : w;
      if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
    }
    out.push(line);
  }
  return out;
}

function Slider({ s, set, k, label, min, max, step = 1, unit = '' }) {
  return (
    <label className="field">
      <span className="field-label inline between">{label}<span className="muted">{s[k]}{unit}</span></span>
      <input type="range" min={min} max={max} step={step} value={s[k]} onChange={set(k)} style={{ accentColor: 'var(--accent)' }} />
    </label>
  );
}

export default function ImageEditor() {
  const { state, actions } = useStore();
  const live = !api.usingMockData;
  const [base, setBase] = useState(null);          // { src, name }
  const [history, setHistory] = useState([]);      // earlier bases (undo for image to image)
  const [img, setImg] = useState(null);
  const [s, setS] = useState(START);
  const [err, setErr] = useState('');
  const [prompt, setPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [note, setNote] = useState('');
  const canvas = useRef(null);
  const input = useRef(null);
  const set = (k) => (e) => setS((x) => ({ ...x, [k]: e.target.type === 'range' || e.target.type === 'number' ? Number(e.target.value) : e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  // An image sent from the Studio ("Edit image")
  useEffect(() => {
    if (state.editorImage) { setBase(state.editorImage); setHistory([]); setS(START); actions.openInEditor(null); }
  }, [state.editorImage]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (base) loadImg(base.src).then(setImg).catch((e) => setErr(e.message)); else setImg(null); }, [base]);
  useEffect(() => { if (img && canvas.current) render(img, s, canvas.current); }, [img, s]);

  const open = async (file) => {
    setErr('');
    if (!file?.type.startsWith('image/')) { setErr('Pick a photo.'); return; }
    try { const p = await shrinkImage(file, 2048); setBase({ src: p.src, name: file.name }); setHistory([]); setS(START); } catch (e) { setErr(e.message); }
  };
  const output = (type = 'image/png') => render(img, s).toDataURL(type, 0.92);
  const download = () => {
    const a = document.createElement('a');
    a.href = output('image/png');
    a.download = `${(base.name || 'image').replace(/\.[a-z0-9]+$/i, '')}-edited.png`;
    a.click();
  };
  const toStudio = () => {
    const c = render(img, s);
    actions.setStudio((st) => ({ uploads: [...st.uploads, { kind: 'photo', id: `${Date.now().toString(36)}e`, name: `${base.name || 'image'} (edited)`, src: c.toDataURL('image/jpeg', 0.9), width: c.width, height: c.height }] }));
    setNote('Added to the Studio.');
    setTimeout(() => setNote(''), 3000);
  };
  const imageToImage = async () => {
    setErr(''); setAiBusy(true);
    try {
      // Send the current picture (with your edits) at most 1536 px, as JPEG, to keep it quick.
      const c = render(img, s);
      const k = Math.min(1, 1536 / Math.max(c.width, c.height));
      const small = document.createElement('canvas'); small.width = Math.round(c.width * k); small.height = Math.round(c.height * k);
      small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
      const size = small.width > small.height * 1.2 ? '1536x1024' : small.height > small.width * 1.2 ? '1024x1536' : '1024x1024';
      const r = await api.imageToImage({ image: small.toDataURL('image/jpeg', 0.92), prompt, size });
      setHistory((h) => [...h, base]);
      setBase({ src: r.image, name: base.name });
      setS((x) => ({ ...START, shape: x.shape }));
    } catch (e) { setErr(e.message); } finally { setAiBusy(false); }
  };
  const undoAi = () => { setBase(history[history.length - 1]); setHistory((h) => h.slice(0, -1)); };
  const studioPhotos = state.studio.uploads.filter((u) => u.kind === 'photo');

  if (!base) {
    return (
      <section aria-labelledby="ie-h" className="card">
        <div className="card-head"><div className="stack" style={{ '--gap': '2px' }}><h2 id="ie-h" className="h2">Image editor</h2><span className="small muted">Crop for each platform, fix the light, add text, or change it with AI.</span></div></div>
        <div className="stack" style={{ padding: 24, '--gap': '14px' }}>
          <div role="button" tabIndex={0} aria-label="Open a photo to edit"
            onClick={() => input.current?.click()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); open(e.dataTransfer.files[0]); }}
            className="stack" style={{ '--gap': '6px', alignItems: 'center', padding: '40px 16px', borderRadius: 12, cursor: 'pointer', border: '2px dashed var(--border-strong)', background: 'var(--bg)', textAlign: 'center' }}>
            <Icon name="upload" size={26} color="var(--accent)" />
            <strong className="small">Drop a photo here, or click to choose</strong>
            <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { open(e.target.files[0]); e.target.value = ''; }} />
          </div>
          {studioPhotos.length > 0 && (
            <div className="stack" style={{ '--gap': '8px' }}>
              <span className="field-label">Or pick one from the Studio</span>
              <div className="inline" style={{ gap: 8 }}>
                {studioPhotos.map((p) => <button key={p.id} type="button" onClick={() => setBase({ src: p.src, name: p.name })} style={{ padding: 0, border: '1px solid var(--border)', borderRadius: 10, cursor: 'pointer', background: 'none' }} aria-label={`Edit ${p.name}`}>
                  <img src={p.src} alt="" style={{ width: 84, height: 84, objectFit: 'cover', borderRadius: 9, display: 'block' }} /></button>)}
              </div>
            </div>
          )}
          {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="ie-h" className="card">
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}><h2 id="ie-h" className="h2">Image editor</h2><span className="small muted">{base.name}</span></div>
        <div className="inline" style={{ gap: 6 }}>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setS(START)}>Reset edits</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => { setBase(null); setHistory([]); }}>Open another</button>
          <button type="button" className="btn btn-sm" onClick={toStudio}>Use in Studio</button>
          <button type="button" className="btn btn-sm btn-primary" onClick={download}>Download PNG</button>
        </div>
      </div>
      {note && <div role="status" className="small" style={{ padding: '8px 24px', color: 'var(--accent-ink)' }}>{note}</div>}
      <div className="inline" style={{ gap: 24, padding: 24, alignItems: 'flex-start' }}>
        <div style={{ flex: '2 1 360px', minWidth: 0, display: 'grid', placeItems: 'center', background: 'repeating-conic-gradient(var(--bg) 0 25%, var(--surface) 0 50%) 0 0 / 20px 20px', borderRadius: 12, padding: 12 }}>
          <canvas ref={canvas} aria-label="Edited image preview" style={{ maxWidth: '100%', maxHeight: 560, borderRadius: 6, boxShadow: '0 1px 6px rgba(0,0,0,.15)' }} />
        </div>

        <div className="stack" style={{ flex: '1 1 280px', '--gap': '16px' }}>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, '--gap': '8px' }}>
            <legend className="label-caps" style={{ marginBottom: 6 }}>Shape</legend>
            <div className="inline" style={{ gap: 6 }}>{SHAPES.map((x) => <button key={x.id} type="button" className="chip chip-sm" aria-pressed={s.shape === x.id} onClick={() => setS((v) => ({ ...v, shape: x.id, x: 0, y: 0 }))}>{x.label}</button>)}</div>
            <Slider s={s} set={set} k="zoom" label="Zoom" min={1} max={3} step={0.05} unit="×" />
            <Slider s={s} set={set} k="x" label="Move left / right" min={-1} max={1} step={0.02} />
            <Slider s={s} set={set} k="y" label="Move up / down" min={-1} max={1} step={0.02} />
            <div className="inline" style={{ gap: 6 }}>
              <button type="button" className="btn btn-sm" onClick={() => setS((v) => ({ ...v, rotate: (v.rotate + 270) % 360 }))}>↺ Rotate left</button>
              <button type="button" className="btn btn-sm" onClick={() => setS((v) => ({ ...v, rotate: (v.rotate + 90) % 360 }))}>↻ Rotate right</button>
              <button type="button" className="btn btn-sm" aria-pressed={s.flip} onClick={() => setS((v) => ({ ...v, flip: !v.flip }))}>⇋ Flip</button>
            </div>
          </fieldset>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, '--gap': '8px' }}>
            <legend className="label-caps" style={{ marginBottom: 6 }}>Light and color</legend>
            <div className="inline" style={{ gap: 6 }}>{LOOKS.map((l) => <button key={l.id} type="button" className="chip chip-sm" aria-pressed={s.look === l.id} onClick={() => setS((v) => ({ ...v, look: l.id }))}>{l.label}</button>)}</div>
            <Slider s={s} set={set} k="brightness" label="Brightness" min={40} max={170} unit="%" />
            <Slider s={s} set={set} k="contrast" label="Contrast" min={40} max={170} unit="%" />
            <Slider s={s} set={set} k="saturate" label="Color" min={0} max={200} unit="%" />
            <Slider s={s} set={set} k="blur" label="Soften" min={0} max={8} step={0.5} unit="px" />
          </fieldset>

          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, '--gap': '8px' }}>
            <legend className="label-caps" style={{ marginBottom: 6 }}>Text</legend>
            <textarea className="textarea" rows={2} aria-label="Text on the image" placeholder="e.g. Fall special · 20% off this week" value={s.text} onChange={set('text')} />
            <div className="inline" style={{ gap: 8 }}>
              {['top', 'middle', 'bottom'].map((p) => <button key={p} type="button" className="chip chip-sm" aria-pressed={s.textPos === p} onClick={() => setS((v) => ({ ...v, textPos: p }))}>{p[0].toUpperCase() + p.slice(1)}</button>)}
              <label className="inline small" style={{ gap: 6 }}>Color <input type="color" value={s.textColor} onChange={set('textColor')} aria-label="Text color" /></label>
              <label className="inline small" style={{ gap: 6 }}><input type="checkbox" checked={s.textBar} onChange={set('textBar')} /> Dark band</label>
            </div>
            <Slider s={s} set={set} k="textSize" label="Text size" min={3} max={16} step={0.5} unit="%" />
          </fieldset>

          <fieldset className="stack" style={{ border: 0, padding: 14, margin: 0, '--gap': '8px', borderRadius: 12, background: 'var(--bg)' }}>
            <legend className="label-caps" style={{ padding: '0 4px' }}>Image to image (AI)</legend>
            <span className="tiny muted" style={{ lineHeight: 1.45 }}>Describe the change and OpenAI’s image model makes a new version of this picture. Uses your ChatGPT (OpenAI) key and is billed to it.</span>
            <textarea className="textarea" rows={2} aria-label="Describe how to change the image" placeholder="e.g. Put the product on a marble counter with soft morning light" value={prompt} onChange={(e) => setPrompt(e.target.value)} />
            <div className="inline" style={{ gap: 8 }}>
              <button type="button" className="btn btn-sm btn-primary" disabled={!live || !prompt.trim() || aiBusy} onClick={imageToImage}>{aiBusy ? 'Making it… (up to a minute)' : 'Make it'}</button>
              {history.length > 0 && <button type="button" className="btn btn-sm btn-ghost" onClick={undoAi}>Undo AI change</button>}
            </div>
            {!live && <span className="tiny" style={{ color: 'var(--warn-ink)' }}>Off in sample mode. Start the backend and connect ChatGPT (OpenAI) on <a href="#/ai">AI connections</a>.</span>}
          </fieldset>
          {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
        </div>
      </div>
    </section>
  );
}
