// Photos and clips people add in the app: shrunk in the browser so they stay light, and never uploaded anywhere
// until a page sends them on purpose (e.g. to the AI you connected).
const MAX_SIDE = 1024;

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** A photo → { id, name, src } where src is a JPEG data URL at most `maxSide` px on the long side. */
export function shrinkImage(file, maxSide = MAX_SIDE) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);   // transparent PNGs get a white background
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve({ id: uid(), name: file.name, src: c.toDataURL('image/jpeg', 0.85), width: c.width, height: c.height });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} isn’t a photo this app can open.`)); };
    img.src = url;
  });
}

/** A video clip → { id, name, url (for playing here), thumb (JPEG data URL), duration (s), width, height } */
export function readClip(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.preload = 'metadata'; v.playsInline = true;
    const fail = () => { URL.revokeObjectURL(url); reject(new Error(`${file.name} isn’t a video this app can open.`)); };
    v.onerror = fail;
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 0) / 2); };
    v.onseeked = () => {
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight || 1));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(v.videoWidth * k)); c.height = Math.max(1, Math.round(v.videoHeight * k));
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      resolve({ id: uid(), name: file.name, url, thumb: c.toDataURL('image/jpeg', 0.8), duration: v.duration, width: v.videoWidth, height: v.videoHeight });
    };
    v.src = url;
  });
}

export const fmtDuration = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '?');
