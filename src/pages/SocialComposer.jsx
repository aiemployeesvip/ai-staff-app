// Social media: drag in videos, photos, audio or any file, preview each, pick which signed-in sites it
// goes to, and (for YouTube, which asks the most) fill in the full upload details. Then post them all.
import { useState, useRef, useEffect } from 'react';
import { PageHeader, Icon } from '../components/ui.jsx';
import { uploadFile, composePost, getScheduledPosts } from '../api/client.js';

const PLATFORMS = [
  { id: 'youtube', name: 'YouTube' }, { id: 'youtubeshorts', name: 'YT Shorts' }, { id: 'tiktok', name: 'TikTok' }, { id: 'instagram', name: 'Instagram' },
  { id: 'facebook', name: 'Facebook' }, { id: 'x', name: 'X' }, { id: 'linkedin', name: 'LinkedIn' },
];
const kindOf = (file) => {
  const t = file.type || '';
  if (t.startsWith('video') || /\.(mp4|mov|m4v|webm|mkv|avi|wmv|flv|3gp)$/i.test(file.name)) return 'video';
  if (t.startsWith('audio') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name)) return 'audio';
  if (t.startsWith('image') || /\.(jpe?g|png|gif|webp|avif|heic|heif)$/i.test(file.name)) return 'image';
  return 'file';
};
// Which platforms to tick by default for each kind.
const AUTO = { video: ['youtube', 'tiktok', 'instagram', 'facebook', 'x'], image: ['instagram', 'facebook', 'x'], audio: [], file: [] };
const human = (n) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

// YouTube's upload questions, grouped.
const YT_GROUPS = [
  { group: 'Basics', fields: [
    { k: 'madeForKids', label: 'Audience', type: 'radio', options: ['Not made for kids', 'Made for kids'] },
    { k: 'title', label: 'Title', type: 'text', ph: 'Video title' },
    { k: 'description', label: 'Description', type: 'textarea', ph: 'Tell viewers about your video' },
    { k: 'playlist', label: 'Playlist', type: 'text', ph: 'Add to a playlist' },
    { k: 'category', label: 'Category', type: 'select', options: ['People & Blogs', 'Film & Animation', 'Autos & Vehicles', 'Music', 'Pets & Animals', 'Sports', 'Travel & Events', 'Gaming', 'Comedy', 'Entertainment', 'News & Politics', 'Howto & Style', 'Education', 'Science & Technology', 'Nonprofits & Activism'] },
    { k: 'tags', label: 'Tags', type: 'text', ph: 'comma, after, each tag', help: '0/500 — minor role in search' },
    { k: 'language', label: 'Video language', type: 'select', options: ['Select', 'English', 'Spanish', 'French', 'German', 'Portuguese', 'Hindi', 'Arabic', 'Chinese', 'Japanese'] },
  ] },
  { group: 'Disclosures & audience', fields: [
    { k: 'ageRestriction', label: 'Restrict to viewers over 18', type: 'switch' },
    { k: 'paidPromotion', label: 'Contains paid promotion', type: 'switch' },
    { k: 'brandPartnership', label: 'Paid partnership / brand connection', type: 'switch' },
    { k: 'aiContent', label: 'Altered or synthetic (AI) content', type: 'radio', options: ['No', 'Yes'] },
    { k: 'collaborator', label: 'Invite a collaborator', type: 'text', ph: 'Channel or email' },
    { k: 'accessCode', label: 'Access code', type: 'text', ph: 'Optional' },
  ] },
  { group: 'More options', fields: [
    { k: 'autoChapters', label: 'Allow automatic chapters', type: 'switch', def: true },
    { k: 'featuredPlaces', label: 'Allow automatic places', type: 'switch', def: true },
    { k: 'autoConcepts', label: 'Allow automatic concepts', type: 'switch' },
    { k: 'captionCert', label: 'Caption certification', type: 'select', options: ['None', 'Contains certified captions', 'Does not contain certified captions'] },
    { k: 'recordingDate', label: 'Recording date', type: 'date' },
    { k: 'location', label: 'Video location', type: 'text', ph: 'Where it was recorded' },
    { k: 'license', label: 'License', type: 'select', options: ['Standard YouTube License', 'Creative Commons – Attribution'] },
    { k: 'allowEmbedding', label: 'Allow embedding', type: 'switch', def: true },
    { k: 'notifySubs', label: 'Publish to feed & notify subscribers', type: 'switch', def: true },
    { k: 'shortsRemix', label: 'Shorts remixing', type: 'select', options: ['Allow video and audio remixing', 'Allow only audio remixing', 'Don’t allow remixing'] },
  ] },
  { group: 'Comments & ratings', fields: [
    { k: 'comments', label: 'Comments', type: 'select', options: ['On', 'Hold all for review', 'Hold potentially inappropriate for review', 'Off'] },
    { k: 'commentSort', label: 'Sort by', type: 'select', options: ['Top', 'Newest'] },
    { k: 'showLikes', label: 'Show how many viewers like this video', type: 'switch', def: true },
  ] },
];
const YT_DEFAULTS = (() => { const d = {}; for (const g of YT_GROUPS) for (const f of g.fields) d[f.k] = f.type === 'radio' ? f.options[0] : f.type === 'switch' ? !!f.def : f.type === 'select' ? f.options[0] : ''; return d; })();

let uid = 0;
export default function SocialComposer() {
  const [items, setItems] = useState([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const [textPost, setTextPost] = useState('');                 // plain-text post (no file needed)
  const [globalPlatforms, setGlobalPlatforms] = useState([]);   // default sites for new files (always visible)
  const [schedOn, setSchedOn] = useState(false);
  const [schedWhen, setSchedWhen] = useState('');
  const [live, setLive] = useState(false);                      // post to all at once, each site in its own screen tile
  const [scheduled, setScheduled] = useState([]);               // upcoming posts on the calendar
  const fileInput = useRef(null);
  useEffect(() => () => items.forEach((it) => it.url && URL.revokeObjectURL(it.url)), []); // eslint-disable-line
  const loadScheduled = () => getScheduledPosts().then(setScheduled).catch(() => {});
  useEffect(() => { loadScheduled(); }, []);

  const addFiles = (fileList) => {
    const next = [...fileList].map((file) => {
      const kind = kindOf(file);
      const platforms = globalPlatforms.length ? globalPlatforms : AUTO[kind];   // inherit the default selection
      return { id: ++uid, file, kind, url: kind === 'file' ? null : URL.createObjectURL(file),
        caption: '', platforms, showYt: true, yt: { ...YT_DEFAULTS, title: file.name.replace(/\.[^.]+$/, '') }, thumb: null };
    });
    setItems((cur) => [...cur, ...next]);
  };
  const toggleGlobal = (pid) => setGlobalPlatforms((cur) => (cur.includes(pid) ? cur.filter((p) => p !== pid) : [...cur, pid]));
  const onDrop = (e) => { e.preventDefault(); setDrag(false); if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files); };
  const update = (id, patch) => setItems((cur) => cur.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  const updateYt = (id, k, v) => setItems((cur) => cur.map((it) => (it.id === id ? { ...it, yt: { ...it.yt, [k]: v } } : it)));
  const togglePlatform = (id, pid) => setItems((cur) => cur.map((it) => {
    if (it.id !== id) return it;
    const on = it.platforms.includes(pid);
    const platforms = on ? it.platforms.filter((p) => p !== pid) : [...it.platforms, pid];
    return { ...it, platforms, showYt: pid === 'youtube' ? !on : it.showYt };
  }));
  const remove = (id) => setItems((cur) => { const it = cur.find((x) => x.id === id); if (it?.url) URL.revokeObjectURL(it.url); return cur.filter((x) => x.id !== id); });

  // rehearse: run every step on each site but stop before the final Post click (nothing goes out).
  const post = async ({ rehearse = false } = {}) => {
    const ready = items.filter((it) => it.platforms.length);
    const text = textPost.trim();
    if (!ready.length && !text) { setNote({ tone: 'warn', text: 'Write a post or add a file, and pick at least one site.' }); return; }
    setBusy(rehearse ? 'rehearse' : 'post'); setNote(null);
    try {
      const payload = [];
      // Text plus a picture/video is ONE post: the text is the caption of each file that has none of its
      // own. Only text with no files is posted as a text-only post (sending both made Instagram get a
      // second, caption-only post that always fails).
      if (text && !ready.length) {
        const platforms = globalPlatforms.length ? globalPlatforms : ['x', 'facebook', 'linkedin'];
        payload.push({ path: '', caption: text, platforms, youtube: null });
      }
      for (const it of ready) {
        const { path } = await uploadFile(it.file);
        let thumbPath = null;
        if (it.thumb) { try { thumbPath = (await uploadFile(it.thumb)).path; } catch { /* optional */ } }
        payload.push({ path, caption: it.caption || text || it.yt.title, platforms: it.platforms, youtube: (it.platforms.includes('youtube') || it.platforms.includes('youtubeshorts')) ? { ...it.yt, thumbnail: thumbPath } : null });
      }
      const when = schedOn && schedWhen ? new Date(schedWhen).toISOString() : null;
      const r = await composePost(payload, rehearse ? null : when, { live: live && (rehearse || !when), dryRun: rehearse });
      if (rehearse) {
        const readyOn = r.results.flatMap((x) => x.ready || []), bad = r.results.flatMap((x) => x.failed || []);
        setNote({ tone: bad.length ? 'warn' : 'accent', text: `Rehearsal done — nothing was posted. Ready to post on: ${readyOn.join(', ') || 'none'}.${bad.length ? ` Problems: ${bad.join('; ')}.` : ''}` });
        return;   // keep the post so you can send it for real
      }
      const ok = r.results.filter((x) => x.ok).length;
      setNote({ tone: 'accent', text: when
        ? `Scheduled ${ok} of ${payload.length} for ${new Date(schedWhen).toLocaleString()}. Added to the calendar.`
        : `Sent ${ok} of ${payload.length}. Zoe is posting now — she'll confirm when each one is up.` });
      setItems([]); setTextPost(''); setSchedOn(false); setSchedWhen(''); loadScheduled();
    } catch (e) { setNote({ tone: 'danger', text: e.message }); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Social media" sub="Write a text post, or drop in videos, photos, audio or any file. Pick where it goes and post." />

      {/* Plain text post — no file needed (great for X, Facebook, LinkedIn) */}
      <section className="card card-pad stack" style={{ '--gap': '6px' }}>
        <strong className="small">Write a post</strong>
        <textarea className="textarea" rows={3} value={textPost} onChange={(e) => setTextPost(e.target.value)}
          placeholder="What's on your mind? Post text on its own, or add a photo/video below and this becomes its caption." style={{ minHeight: 70 }} />
        <span className="tiny muted">Goes to the sites you pick in “Post to” below. Add a file underneath only if you want media.</span>
      </section>

      {/* Drag & drop */}
      <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
        onClick={() => fileInput.current?.click()} role="button" tabIndex={0}
        style={{ border: `2px dashed ${drag ? 'var(--accent)' : 'var(--border-strong)'}`, borderRadius: 14, padding: '34px 20px', textAlign: 'center', cursor: 'pointer', background: drag ? 'var(--accent-soft)' : 'var(--bg)' }}>
        <Icon name="upload" size={26} />
        <div className="small" style={{ fontWeight: 600, marginTop: 8 }}>Drag files here, or click to choose</div>
        <div className="tiny muted" style={{ marginTop: 2 }}>Video (MP4, MOV…), photos, audio (MP3…) or any file · add as many as you like</div>
        <input ref={fileInput} type="file" multiple hidden onChange={(e) => { if (e.target.files?.length) addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {/* Always visible: where files go by default, and scheduling + the calendar */}
      <section className="card card-pad stack" style={{ '--gap': '14px' }}>
        <div className="stack" style={{ '--gap': '6px' }}>
          <strong className="small">Post to</strong>
          <span className="tiny muted">The sites files go to by default. You can still change them on each file.</span>
          <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
            {PLATFORMS.map((p) => {
              const on = globalPlatforms.includes(p.id);
              return (
                <label key={p.id} className="inline" style={{ gap: 6, padding: '5px 12px', borderRadius: 999, cursor: 'pointer', border: '1px solid var(--border)', background: on ? 'var(--accent-soft)' : 'transparent' }}>
                  <input type="checkbox" checked={on} onChange={() => toggleGlobal(p.id)} style={{ width: 14, height: 14, accentColor: 'var(--accent)' }} />
                  <span className="tiny" style={{ fontWeight: 600, color: on ? 'var(--accent-ink)' : 'var(--muted)' }}>{p.name}</span>
                </label>
              );
            })}
          </div>
        </div>
        <div className="stack" style={{ '--gap': '8px', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
          <label className="inline" style={{ gap: 10, cursor: 'pointer', flexWrap: 'wrap' }}>
            <input type="checkbox" checked={schedOn} onChange={(e) => setSchedOn(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--accent)', flex: 'none' }} />
            <span className="small" style={{ fontWeight: 600 }}>Would you like to schedule this post?</span>
            {schedOn && <input type="datetime-local" className="input" value={schedWhen} onChange={(e) => setSchedWhen(e.target.value)} style={{ maxWidth: 240, minHeight: 36 }} />}
          </label>
          {schedOn && !schedWhen && <span className="tiny" style={{ color: 'var(--warn-ink)' }}>Pick a date and time.</span>}
        </div>
        <div className="stack" style={{ '--gap': '4px', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
          <label className="inline" style={{ gap: 10, cursor: schedOn ? 'not-allowed' : 'pointer', flexWrap: 'wrap', opacity: schedOn ? 0.5 : 1 }}>
            <input type="checkbox" checked={live && !schedOn} disabled={schedOn} onChange={(e) => setLive(e.target.checked)} style={{ width: 16, height: 16, accentColor: 'var(--accent)', flex: 'none' }} />
            <span className="small" style={{ fontWeight: 600 }}>Live split-screen</span>
          </label>
          <span className="tiny muted" style={{ lineHeight: 1.45, paddingLeft: 26 }}>
            Posts to every site at the same time, each in its own window tiled across your screen (4 sites = 4 quarters), so you can watch them all go.
            {schedOn && ' Not available for scheduled posts.'}
          </span>
        </div>
        {scheduled.length > 0 && (
          <div className="stack" style={{ '--gap': '4px', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
            <span className="tiny" style={{ fontWeight: 600 }}>On the calendar ({scheduled.length})</span>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {scheduled.map((s) => (
                <li key={s.id} className="inline between" style={{ gap: 10, padding: '7px 0', borderTop: '1px solid var(--border-soft)', flexWrap: 'nowrap' }}>
                  <span className="small" style={{ flex: 'none', fontWeight: 600 }}>{new Date(s.runAt).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                  <span className="tiny muted" style={{ flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.caption || s.media}</span>
                  <span className="tiny muted" style={{ flex: 'none' }}>{(s.platforms || []).join(', ')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {note && <div className="small" style={{ padding: '12px 14px', borderRadius: 10, marginTop: 4, background: note.tone === 'danger' ? 'var(--danger-soft)' : note.tone === 'warn' ? 'var(--warn-soft)' : 'var(--accent-soft)', color: note.tone === 'danger' ? 'var(--danger-ink)' : note.tone === 'warn' ? 'var(--warn-ink)' : 'var(--accent-ink)' }}>{note.text}</div>}

      {items.map((it) => (
        <section key={it.id} className="card card-pad stack" style={{ '--gap': '14px' }}>
          <div className="inline" style={{ gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <Preview it={it} />
            <div className="stack" style={{ '--gap': '6px', flex: '1 1 260px', minWidth: 0 }}>
              <div className="inline between" style={{ gap: 10 }}>
                <strong className="small" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.file.name}</strong>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => remove(it.id)} aria-label="Remove"><Icon name="close" size={15} /></button>
              </div>
              <span className="tiny muted">{it.kind} · {human(it.file.size)}</span>
            </div>
          </div>

          {/* Where it goes */}
          <div className="stack" style={{ '--gap': '6px' }}>
            <span className="tiny" style={{ fontWeight: 600 }}>Post to</span>
            <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
              {PLATFORMS.map((p) => {
                const on = it.platforms.includes(p.id);
                return (
                  <label key={p.id} className="inline" style={{ gap: 6, padding: '5px 12px', borderRadius: 999, cursor: 'pointer', border: '1px solid var(--border)', background: on ? 'var(--accent-soft)' : 'transparent' }}>
                    <input type="checkbox" checked={on} onChange={() => togglePlatform(it.id, p.id)} style={{ width: 14, height: 14, accentColor: 'var(--accent)' }} />
                    <span className="tiny" style={{ fontWeight: 600, color: on ? 'var(--accent-ink)' : 'var(--muted)' }}>{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Multimedia detail */}
          <div className="stack" style={{ '--gap': '10px', borderTop: '1px solid var(--border-soft)', paddingTop: 12 }}>
            <button type="button" className="inline between" onClick={() => update(it.id, { showYt: !it.showYt })} style={{ gap: 6, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
              <span className="inline" style={{ gap: 6 }}><Icon name={it.showYt ? 'down' : 'next'} size={15} /><strong className="small">Multimedia detail</strong></span>
              <span className="tiny muted">Most fields are optional</span>
            </button>
            {it.showYt && (
              <div className="stack" style={{ '--gap': '16px' }}>
                {/* Text caption / post — at the top */}
                <label className="stack" style={{ '--gap': '4px' }}>
                  <span className="small" style={{ fontWeight: 600 }}>Text caption / post</span>
                  <textarea className="textarea" rows={2} value={it.caption} onChange={(e) => update(it.id, { caption: e.target.value })} placeholder="The words that go with this post (also used as the video title)" style={{ minHeight: 44 }} />
                </label>
                {(it.platforms.includes('youtube') || it.platforms.includes('youtubeshorts')) && <>
                  <ThumbRow it={it} onPick={(f) => update(it.id, { thumb: f })} />
                  {YT_GROUPS.map((g) => (
                    <div key={g.group} className="stack" style={{ '--gap': '10px' }}>
                      <span className="tiny" style={{ fontWeight: 700, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.04em' }}>{g.group}</span>
                      {g.fields.map((f) => <Field key={f.k} f={f} value={it.yt[f.k]} onChange={(v) => updateYt(it.id, f.k, v)} />)}
                    </div>
                  ))}
                </>}
              </div>
            )}
          </div>
        </section>
      ))}

      {(items.length > 0 || textPost.trim()) && (
        <div className="inline between" style={{ gap: 12, position: 'sticky', bottom: 0, padding: '12px 16px', margin: '0 -16px', background: 'var(--bg)', borderTop: '1px solid var(--border-soft)', zIndex: 2 }}>
          <span className="tiny muted">{items.length ? `${items.length} file${items.length === 1 ? '' : 's'}${textPost.trim() ? ' with your caption' : ''}` : 'Text post'} ready</span>
          <span className="inline" style={{ gap: 8 }}>
            {!schedOn && (
              <button type="button" className="btn" disabled={busy} onClick={() => post({ rehearse: true })}
                title="Runs every step on each site but stops right before the final Post click. Nothing is published.">
                {busy === 'rehearse' ? 'Rehearsing…' : 'Rehearse (don’t post)'}
              </button>
            )}
            <button type="button" className="btn btn-primary" disabled={!!busy || (schedOn && !schedWhen)} onClick={() => post()}>{busy && busy !== 'rehearse' ? (schedOn ? 'Scheduling…' : 'Posting…') : schedOn ? 'Schedule post' : 'Post to selected sites'}</button>
          </span>
        </div>
      )}
    </>
  );
}

function Preview({ it }) {
  const box = { width: 150, height: 110, borderRadius: 10, objectFit: 'cover', background: 'var(--surface-2)', flex: 'none' };
  if (it.kind === 'video') return <video src={it.url} style={box} muted controls />;
  if (it.kind === 'image') return <img src={it.url} alt={it.file.name} style={box} />;
  if (it.kind === 'audio') return <div style={{ ...box, height: 60, display: 'flex', alignItems: 'center', padding: 8 }}><audio src={it.url} controls style={{ width: '100%' }} /></div>;
  return <div style={{ ...box, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}><Icon name="file" size={26} /><span className="tiny muted">{(it.file.name.split('.').pop() || 'file').toUpperCase()}</span></div>;
}

function ThumbRow({ it, onPick }) {
  const ref = useRef(null);
  return (
    <div className="inline between" style={{ gap: 12 }}>
      <div className="stack" style={{ '--gap': '2px' }}>
        <strong className="small">Thumbnail</strong>
        <span className="tiny muted">A picture that shows as the video's cover.</span>
      </div>
      <div className="inline" style={{ gap: 8 }}>
        {it.thumb && <img src={URL.createObjectURL(it.thumb)} alt="thumbnail" style={{ width: 64, height: 40, objectFit: 'cover', borderRadius: 6 }} />}
        <button type="button" className="btn btn-sm" onClick={() => ref.current?.click()}>{it.thumb ? 'Change' : 'Upload'}</button>
        <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => { if (e.target.files?.[0]) onPick(e.target.files[0]); e.target.value = ''; }} />
      </div>
    </div>
  );
}

function Field({ f, value, onChange }) {
  const row = { gap: 10, flexWrap: 'wrap', alignItems: 'center' };
  if (f.type === 'switch') return (
    <label className="inline between" style={{ gap: 12, cursor: 'pointer' }}>
      <span className="small">{f.label}</span>
      <input type="checkbox" role="switch" checked={!!value} onChange={(e) => onChange(e.target.checked)} style={{ width: 20, height: 20, accentColor: 'var(--accent)', flex: 'none' }} />
    </label>
  );
  if (f.type === 'radio') return (
    <div className="stack" style={{ '--gap': '4px' }}>
      <span className="small">{f.label}</span>
      <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
        {f.options.map((o) => (
          <button key={o} type="button" className="chip chip-sm" aria-pressed={value === o} onClick={() => onChange(o)}>{o}</button>
        ))}
      </div>
    </div>
  );
  return (
    <label className="inline between" style={row}>
      <span className="small" style={{ flex: '0 0 150px' }}>{f.label}{f.help ? <span className="tiny muted" style={{ display: 'block', fontWeight: 400 }}>{f.help}</span> : null}</span>
      {f.type === 'textarea' ? <textarea className="textarea" rows={2} value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.ph} style={{ flex: '1 1 240px', minHeight: 44 }} />
        : f.type === 'select' ? <select className="select" value={value} onChange={(e) => onChange(e.target.value)} style={{ flex: '1 1 200px' }}>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        : <input className="input" type={f.type === 'date' ? 'date' : 'text'} value={value} onChange={(e) => onChange(e.target.value)} placeholder={f.ph} style={{ flex: '1 1 200px', minHeight: 38 }} />}
    </label>
  );
}
