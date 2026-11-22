// Local GPU setup (Remy's tab): what graphics card this computer has, how much video memory is free and who is
// using it, which tools are installed, and whether ComfyUI (local image and video generation) is running.
// Read-only: it never installs or starts anything.
import { execFile } from 'node:child_process';
import { statfs } from 'node:fs/promises';
import { homedir, totalmem, freemem, cpus } from 'node:os';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { HttpError } from './auth.js';
import { db } from './db.js';

const run = (cmd, args) => new Promise((resolve) => {
  execFile(cmd, args, { timeout: 6000, maxBuffer: 1_000_000 }, (err, stdout) => resolve(err ? null : String(stdout).trim()));
});
const num = (s) => (s == null || s === '' || /N\/A|Not Supported/i.test(s) ? null : Number(s));

async function nvidia() {
  const out = await run('nvidia-smi', ['--query-gpu=name,memory.total,memory.used,driver_version,utilization.gpu,temperature.gpu', '--format=csv,noheader,nounits']);
  if (!out) return null;
  const gpus = out.split('\n').map((l) => l.split(',').map((x) => x.trim())).map(([name, total, used, driver, util, temp]) => ({
    vendor: 'NVIDIA', name, vramMB: num(total), usedMB: num(used), driver, util: num(util), temp: num(temp),
  }));
  const appsOut = await run('nvidia-smi', ['--query-compute-apps=pid,process_name,used_memory', '--format=csv,noheader,nounits']);
  const apps = (appsOut || '').split('\n').filter(Boolean).map((l) => l.split(',').map((x) => x.trim())).map(([pid, path, mem]) => ({
    pid: Number(pid), name: friendly(path), usedMB: num(mem),
  }));
  return { gpus, apps };
}
// "…/llama-server" with a model path is more useful as "llama-server"; we only show the program's name.
const friendly = (path) => String(path || '').split('/').pop().slice(0, 60);

async function amd() {
  const out = await run('rocm-smi', ['--showproductname', '--showmeminfo', 'vram', '--json']);
  if (!out) return null;
  try {
    const d = JSON.parse(out);
    const gpus = Object.values(d).filter((g) => typeof g === 'object').map((g) => ({
      vendor: 'AMD', name: g['Card series'] || g['Card model'] || 'AMD GPU',
      vramMB: Math.round(Number(g['VRAM Total Memory (B)']) / 1048576) || null, usedMB: Math.round(Number(g['VRAM Total Used Memory (B)']) / 1048576) || null,
    }));
    return { gpus, apps: [] };
  } catch { return null; }
}

async function anyCard() {
  const out = await run('lspci', []);
  const cards = (out || '').split('\n').filter((l) => /VGA|3D controller|Display controller/i.test(l)).map((l) => l.replace(/^.*?(?:VGA compatible controller|3D controller|Display controller):\s*/i, ''));
  return cards.map((name) => ({ vendor: /nvidia/i.test(name) ? 'NVIDIA' : /amd|ati|radeon/i.test(name) ? 'AMD' : /intel/i.test(name) ? 'Intel' : '', name, vramMB: null, usedMB: null, noDriver: /nvidia|amd|radeon/i.test(name) }));
}

const version = async (cmd, args, re) => { const o = await run(cmd, args); return o ? (o.match(re)?.[1] || o.split('\n')[0]).slice(0, 40) : null; };

/** Only addresses on this computer or the local network: this is for a program you run yourself. */
export function localUrl(url) {
  const u = String(url || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/(127\.\d+\.\d+\.\d+|localhost|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(u)) {
    throw new HttpError(400, 'Use the address ComfyUI shows when it starts, like http://127.0.0.1:8188');
  }
  return u;
}

async function comfy(url) {
  try {
    const res = await fetch(`${url}/system_stats`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { url, online: false, error: `answered ${res.status}` };
    const d = await res.json();
    return { url, online: true, version: d.system?.comfyui_version || null, device: d.devices?.[0]?.name || null };
  } catch { return { url, online: false }; }
}

export async function gpuInfo(businessId) {
  const biz = await db.businesses.findOne({ _id: businessId });
  const comfyUrl = biz?.comfyUrl || 'http://127.0.0.1:8188';
  const found = (await nvidia()) || (await amd());
  const gpus = found?.gpus?.length ? found.gpus : await anyCard();
  const [cuda, python, git, ffmpeg, docker, disk, comfyState] = await Promise.all([
    version('nvcc', ['--version'], /release ([\d.]+)/), version('python3', ['--version'], /Python ([\d.]+)/), version('git', ['--version'], /version ([\d.]+)/),
    version('ffmpeg', ['-version'], /version (\S+)/), version('docker', ['--version'], /version ([\d.]+)/),
    statfs(homedir()).then((s) => Math.round((s.bavail * s.bsize) / 1e9)).catch(() => null), comfy(comfyUrl),
  ]);
  return {
    gpus, apps: found?.apps || [],
    tools: { cuda, python, git, ffmpeg, docker },
    diskFreeGB: disk, ramGB: Math.round(totalmem() / 1e9), ramFreeGB: Math.round(freemem() / 1e9), cpu: cpus()[0]?.model || '',
    comfy: { ...comfyState, installed: existsSync(join(homedir(), 'ComfyUI', 'main.py')) },
  };
}

export async function saveComfyUrl(businessId, url) {
  const u = localUrl(url);
  await db.businesses.updateOne({ _id: businessId }, { $set: { comfyUrl: u } });
  return comfy(u);
}
