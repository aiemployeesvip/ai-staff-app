// Remy's "Local GPU setup" tab: checks this computer's graphics card and tools, says what it can run locally
// (images, video, voice), and walks through setting up ComfyUI. It only reads: the commands are for you to run.
import { useEffect, useState } from 'react';
import * as api from '../api/client.js';

const SAMPLE = {
  sample: true,
  gpus: [{ vendor: 'NVIDIA', name: 'NVIDIA GeForce RTX 4070 Laptop GPU', vramMB: 8188, usedMB: 7234, driver: '595.99', util: 0, temp: 48 }],
  apps: [{ pid: 3656, name: 'llama-server', usedMB: 4900 }, { pid: 5256, name: 'llama-server', usedMB: 2100 }],
  tools: { cuda: '12.8', python: '3.12.3', git: '2.43.0', ffmpeg: null, docker: null },
  diskFreeGB: 62, ramGB: 32, ramFreeGB: 20, cpu: 'Intel Core i9 (sample)',
  comfy: { url: 'http://127.0.0.1:8188', online: false, installed: false },
};
const gb = (mb) => (mb == null ? '?' : `${(mb / 1024).toFixed(1)} GB`);

/** What a card with this much video memory can do locally. */
export function capabilities(vramGB, vendor) {
  if (!vramGB) return null;
  const amd = vendor === 'AMD';
  const rows = [
    ['Images (text to image)', vramGB >= 12 ? 'FLUX.1 [dev] (fp8) or SDXL at full quality' : vramGB >= 8 ? 'SDXL, or FLUX.1 [schnell] as a GGUF (Q4)' : vramGB >= 6 ? 'SDXL Turbo or SD 1.5, low resolution' : 'Too little memory: use OpenArt or Midjourney in Site tabs', vramGB >= 6],
    ['Image to image and touch-ups', vramGB >= 8 ? 'SDXL or FLUX img2img and inpainting in ComfyUI' : vramGB >= 6 ? 'SD 1.5 img2img' : 'Use the Image editor’s AI button (OpenAI)', vramGB >= 6],
    ['Video (text or image to video)', vramGB >= 16 ? 'Wan 2.x 14B (fp8/GGUF) or HunyuanVideo, short clips' : vramGB >= 8 ? 'Wan 2.x 1.3B or LTX-Video, 480p clips of a few seconds (slow)' : 'Not practical: use Runway, Kling or Luma in Site tabs', vramGB >= 8],
    ['Upscaling (make images sharper)', 'Real-ESRGAN / 4x-UltraSharp in ComfyUI', vramGB >= 4],
    ['Voiceovers', 'Piper or Kokoro text-to-speech (runs fine even on the CPU)', true],
  ];
  return { rows, note: amd ? 'AMD cards work with ComfyUI through ROCm on Linux; some video models are NVIDIA-only.' : vramGB <= 8 ? 'With 8 GB or less, start ComfyUI with --lowvram and close other AI programs while it works.' : '' };
}

const torchIndex = (driver) => { const v = Number(String(driver || '').split('.')[0]); return v >= 570 ? 'cu128' : v >= 550 ? 'cu124' : 'cu121'; };

function Copy({ cmd }) {
  const [done, setDone] = useState(false);
  return (
    <div className="inline" style={{ gap: 8, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
      <code className="tiny grow" style={{ background: 'var(--bg)', padding: '8px 10px', borderRadius: 8, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{cmd}</code>
      <button type="button" className="btn btn-sm btn-ghost" onClick={async () => { try { await navigator.clipboard.writeText(cmd); setDone(true); setTimeout(() => setDone(false), 1500); } catch { window.prompt('Copy:', cmd); } }}>{done ? 'Copied' : 'Copy'}</button>
    </div>
  );
}

export default function GpuSetup() {
  const live = !api.usingMockData;
  const [info, setInfo] = useState(live ? null : SAMPLE);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('http://127.0.0.1:8188');
  const [comfyMsg, setComfyMsg] = useState('');
  const load = async () => {
    if (!live) return;
    setBusy(true); setErr('');
    try { const i = await api.getGpuInfo(); setInfo(i); setUrl(i.comfy.url); } catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const testComfy = async () => {
    setComfyMsg('');
    if (!live) { setComfyMsg('Sample mode: start the backend to check ComfyUI.'); return; }
    try {
      const c = await api.saveComfyUrl(url);
      setInfo((i) => ({ ...i, comfy: { ...i.comfy, ...c } }));
      setComfyMsg(c.online ? `ComfyUI is running${c.version ? ` (version ${c.version})` : ''}${c.device ? ` on ${c.device}` : ''}.` : 'Nothing answered there. Start ComfyUI with the command below, then test again.');
    } catch (e) { setComfyMsg(e.message); }
  };

  if (!info) return <div className="card card-pad small muted">{err || 'Checking this computer…'}</div>;
  const gpu = info.gpus.find((g) => g.vramMB) || info.gpus.find((g) => g.vendor === 'NVIDIA' || g.vendor === 'AMD') || info.gpus[0];
  const vramGB = gpu?.vramMB ? gpu.vramMB / 1024 : 0;
  const caps = capabilities(Math.round(vramGB), gpu?.vendor);
  const othersMB = info.apps.reduce((n, a) => n + (a.usedMB || 0), 0);
  const low = vramGB && vramGB <= 8.5;
  const t = info.tools;
  const index = torchIndex(gpu?.driver);
  const checks = [
    ['Graphics driver', gpu?.driver ? `${gpu.vendor} ${gpu.driver}` : null, gpu?.noDriver ? 'Install your card’s driver (on Ubuntu: Software & Updates → Additional Drivers).' : gpu?.vendor === 'Intel' || !gpu ? 'No NVIDIA or AMD card found: local video generation needs one.' : ''],
    ['CUDA toolkit', t.cuda, 'Optional: PyTorch brings its own CUDA. Needed only to build some extras.'],
    ['Python 3.10+', t.python, 'sudo apt install python3 python3-venv'],
    ['git', t.git, 'sudo apt install git'],
    ['ffmpeg (video files)', t.ffmpeg, 'sudo apt install ffmpeg'],
    ['Free disk space', info.diskFreeGB != null ? `${info.diskFreeGB} GB free` : null, ''],
  ];

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      {info.sample && <div className="small" style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)' }}><strong>Sample mode.</strong> This shows example numbers. With the backend running it checks this computer for real.</div>}

      <section aria-labelledby="gpu-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="gpu-h" className="h2">This computer’s GPU</h2>
            <span className="small muted">Make images, video and voiceovers on your own graphics card: free per use, and your files never leave this computer.</span>
          </div>
          {live && <button type="button" className="btn btn-sm" onClick={load} disabled={busy}>{busy ? 'Checking…' : 'Check again'}</button>}
        </div>
        <div className="grid-auto" style={{ '--min': '240px', padding: '18px 24px', gap: 16 }}>
          <div className="stack" style={{ '--gap': '6px' }}>
            <span className="label-caps">Graphics card</span>
            <strong>{gpu?.name || 'None found'}</strong>
            {gpu?.vramMB && <>
              <div className="progress" aria-label={`Video memory used: ${gb(gpu.usedMB)} of ${gb(gpu.vramMB)}`}><div style={{ width: `${Math.min(100, (gpu.usedMB / gpu.vramMB) * 100)}%`, height: '100%', background: gpu.usedMB / gpu.vramMB > 0.8 ? '#D97706' : 'var(--accent)' }} /></div>
              <span className="tiny muted">{gb(gpu.vramMB)} video memory · {gb(gpu.usedMB)} in use · {gb(gpu.vramMB - gpu.usedMB)} free{gpu.temp != null ? ` · ${gpu.temp}°C` : ''}</span>
            </>}
            {info.gpus.length > 1 && <span className="tiny muted">Also: {info.gpus.filter((g) => g !== gpu).map((g) => g.name).join(', ')}</span>}
          </div>
          <div className="stack" style={{ '--gap': '6px' }}>
            <span className="label-caps">Using the GPU now</span>
            {info.apps.length ? info.apps.map((a) => <span key={a.pid} className="small">{a.name} <span className="muted">· {gb(a.usedMB)}</span></span>) : <span className="small muted">Nothing</span>}
          </div>
          <div className="stack" style={{ '--gap': '6px' }}>
            <span className="label-caps">Computer</span>
            <span className="small">{info.ramGB} GB memory ({info.ramFreeGB} GB free)</span>
            <span className="small">{info.diskFreeGB ?? '?'} GB free disk</span>
            <span className="tiny muted">{info.cpu}</span>
          </div>
        </div>
        {gpu?.vramMB && othersMB > gpu.vramMB * 0.5 && (
          <div className="small" style={{ margin: '0 24px 18px', padding: '10px 12px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
            Other AI programs ({[...new Set(info.apps.map((a) => a.name))].join(', ')}) are using {gb(othersMB)} of the {gb(gpu.vramMB)}. That’s your local brain (Bonsai) and GUI-Owl. Stop them while making images or video, or the card runs out of memory.
          </div>
        )}
      </section>

      {caps && (
        <section aria-labelledby="can-h" className="card">
          <div className="card-head"><div className="stack" style={{ '--gap': '2px' }}><h2 id="can-h" className="h2">What it can make ({Math.round(vramGB)} GB)</h2><span className="small muted">Model names change fast; newer versions of these usually fit the same memory.</span></div></div>
          <ul style={{ listStyle: 'none', margin: 0, padding: '6px 24px 16px' }}>
            {caps.rows.map(([what, how, ok]) => (
              <li key={what} className="inline" style={{ gap: 12, padding: '10px 0', borderTop: '1px solid var(--border-soft)', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                <span className={`pill ${ok ? 'tone-accent' : 'tone-gray'}`} style={{ minWidth: 72, justifyContent: 'center' }}>{ok ? 'Local' : 'Use cloud'}</span>
                <span className="stack" style={{ '--gap': '2px' }}><strong className="small">{what}</strong><span className="small ink2">{how}</span></span>
              </li>
            ))}
          </ul>
          {caps.note && <div className="tiny muted" style={{ padding: '0 24px 16px' }}>{caps.note}</div>}
        </section>
      )}

      <section aria-labelledby="chk-h" className="card">
        <div className="card-head"><h2 id="chk-h" className="h2">Checklist</h2></div>
        <ul style={{ listStyle: 'none', margin: 0, padding: '6px 24px 16px' }}>
          {checks.map(([name, value, fix]) => (
            <li key={name} className="inline" style={{ gap: 12, padding: '10px 0', borderTop: '1px solid var(--border-soft)', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <span aria-hidden="true" style={{ width: 22, color: value ? 'var(--accent)' : '#D97706', fontWeight: 700 }}>{value ? '✓' : '!'}</span>
              <span className="stack grow" style={{ '--gap': '4px' }}>
                <span className="small"><strong>{name}</strong> <span className="muted">{value ? `· ${value}` : '· not found'}</span></span>
                {!value && fix && (fix.startsWith('sudo') ? <Copy cmd={fix} /> : <span className="tiny muted">{fix}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="comfy-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="comfy-h" className="h2">ComfyUI (local image and video studio)</h2>
            <span className="small muted">The free program that runs image and video models on your GPU. Remy uses it once it’s running.</span>
          </div>
          <span className={`pill ${info.comfy.online ? 'tone-accent' : info.comfy.installed ? 'tone-warn' : 'tone-gray'}`}>{info.comfy.online ? 'Running' : info.comfy.installed ? 'Installed, not running' : 'Not installed'}</span>
        </div>
        <div className="stack" style={{ padding: '16px 24px 20px', '--gap': '12px' }}>
          {!info.comfy.installed && <>
            <span className="small"><strong>1. Install</strong> (about 5 GB, takes a while). Run in a terminal:</span>
            <Copy cmd={`git clone https://github.com/comfyanonymous/ComfyUI ~/ComfyUI && cd ~/ComfyUI && python3 -m venv .venv && . .venv/bin/activate && pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/${index} && pip install -r requirements.txt`} />
          </>}
          <span className="small"><strong>{info.comfy.installed ? '1' : '2'}. Start it</strong>{low ? ' (low-memory mode for your card)' : ''}:</span>
          <Copy cmd={`cd ~/ComfyUI && . .venv/bin/activate && python main.py --listen 127.0.0.1 --port 8188${low ? ' --lowvram' : ''}`} />
          <span className="small"><strong>{info.comfy.installed ? '2' : '3'}. Add models</strong>: download them from Hugging Face into <code>~/ComfyUI/models/checkpoints</code> (images) or <code>models/diffusion_models</code> (video). Start with one image model from the list above.</span>
          <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <input className="input" type="url" aria-label="ComfyUI address" value={url} onChange={(e) => setUrl(e.target.value)} />
            <button type="button" className="btn btn-primary" onClick={testComfy}>Test</button>
            {info.comfy.online && <a className="btn" href={info.comfy.url} target="_blank" rel="noreferrer">Open ComfyUI</a>}
          </div>
          {comfyMsg && <span role="status" className="small">{comfyMsg}</span>}
        </div>
      </section>
    </div>
  );
}
