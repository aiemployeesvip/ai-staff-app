// Train your AI: show it once, by hand, how you post to a site. It watches every click and keystroke in the AI's
// browser, saves the steps as a recording it can replay, and writes a lesson into its memory (Hindsight).
// Every automatic post afterwards also becomes a lesson (what worked, which step broke), listed below.
import { useEffect, useState } from 'react';
import { PageHeader } from '../components/ui.jsx';
import { getTeach, startTeach, stopTeach, getLessons, learnFromLogs } from '../api/client.js';

const SITES = [
  ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['x', 'X (Twitter)'],
  ['tiktok', 'TikTok'], ['linkedin', 'LinkedIn'], ['youtube', 'YouTube'],
];
const nameOf = (id) => (SITES.find(([s]) => s === id) || [id, id])[1];

function Num({ n, done }) {
  return <span style={{ flex: 'none', width: 26, height: 26, borderRadius: 999, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, color: '#fff', background: done ? 'var(--accent)' : 'var(--muted)' }}>{done ? '✓' : n}</span>;
}

export default function TrainAI() {
  const [site, setSite] = useState('facebook');
  const [caption, setCaption] = useState('');
  const [teach, setTeach] = useState({ active: false });
  const [result, setResult] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const loadLessons = () => getLessons(filter).then(setLessons).catch(() => {});
  useEffect(() => { loadLessons(); }, [filter]);
  useEffect(() => {
    const poll = () => getTeach().then(setTeach).catch(() => {});
    poll(); const t = setInterval(poll, 1500); return () => clearInterval(t);
  }, []);

  const run = async (key, fn) => {
    setBusy(key); setErr('');
    try { await fn(); } catch (e) { setErr(e.message); } finally { setBusy(''); }
  };
  const start = () => run('start', async () => { setResult(null); await startTeach(site, caption); setTeach(await getTeach()); });
  const stop = (discard = false) => run('stop', async () => {
    const r = await stopTeach(discard); setTeach({ active: false });
    if (!discard) { setResult(r); loadLessons(); }
  });
  const learnOld = () => run('learn', async () => {
    const r = await learnFromLogs();
    setResult({ learnedOld: r.learned.length }); loadLessons();
  });

  const recording = teach.active;
  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <PageHeader title="Train your AI" sub="Show it once how you post. It remembers your steps, gets better with every post, and you can see everything it learned." />

      <section className="card" style={{ padding: '16px 20px' }}>
        <div className="stack" style={{ '--gap': '16px' }}>
          <div className="inline" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <Num n={1} done={recording || !!result?.steps} />
            <div className="stack" style={{ '--gap': '8px', flex: 1 }}>
              <strong className="small">Pick where you want to teach it to post</strong>
              <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
                {SITES.map(([id, label]) => (
                  <button key={id} type="button" disabled={recording} onClick={() => setSite(id)}
                    className={`btn btn-sm${site === id ? ' btn-primary' : ''}`}>{label}</button>
                ))}
              </div>
              <label className="tiny muted">Caption you'll type (optional, so it knows which text is the caption and can swap in new ones later)
                <input className="input" value={caption} disabled={recording} onChange={(e) => setCaption(e.target.value)} placeholder="e.g. Fresh bread out of the oven!" style={{ marginTop: 4, minHeight: 36 }} />
              </label>
            </div>
          </div>

          <div className="inline" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <Num n={2} done={!!result?.steps} />
            <div className="stack" style={{ '--gap': '8px', flex: 1 }}>
              <strong className="small">Press Start, then post by hand in the AI's browser</strong>
              <span className="tiny muted" style={{ lineHeight: 1.5 }}>The AI's browser opens {nameOf(site)}. Make a normal post, exactly as you always do: click, type, attach your picture or video, press Post. Take your time. It watches every step.</span>
              {!recording
                ? <div><button type="button" className="btn btn-primary" disabled={!!busy} onClick={start}>{busy === 'start' ? 'Starting…' : `Start: I'll post to ${nameOf(site)}`}</button></div>
                : (
                  <div className="stack" style={{ '--gap': '8px' }}>
                    <span className="pill" style={{ background: 'var(--danger-soft, #fde8e8)', color: 'var(--danger-ink, #b91c1c)', width: 'fit-content' }}>● Watching you post to {nameOf(teach.site)}</span>
                    <ol className="tiny" style={{ margin: 0, paddingLeft: 20, maxHeight: 180, overflow: 'auto', lineHeight: 1.7 }}>
                      {(teach.seen || []).length ? teach.seen.map((s, i) => <li key={i}>{s.what}</li>) : <li className="muted">Nothing yet. Start posting in the AI's browser.</li>}
                    </ol>
                  </div>
                )}
            </div>
          </div>

          <div className="inline" style={{ gap: 12, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <Num n={3} done={!!result?.steps} />
            <div className="stack" style={{ '--gap': '8px', flex: 1 }}>
              <strong className="small">When your post is up, press Done</strong>
              <span className="tiny muted">It saves your steps so it can post like you, and writes a lesson into its memory.</span>
              <div className="inline" style={{ gap: 8 }}>
                <button type="button" className="btn btn-primary" disabled={!recording || !!busy} onClick={() => stop(false)}>{busy === 'stop' ? 'Learning…' : 'Done: learn this'}</button>
                <button type="button" className="btn" disabled={!recording || !!busy} onClick={() => stop(true)}>Cancel</button>
              </div>
            </div>
          </div>
        </div>
        {err && <p className="tiny" style={{ color: 'var(--danger-ink, #b91c1c)', marginTop: 12 }}>{err}</p>}
      </section>

      {result?.steps && (
        <section className="card" style={{ padding: '16px 20px' }}>
          <strong className="small">Learned how to post to {nameOf(result.site)} ✓</strong>
          <ol className="small" style={{ margin: '8px 0', paddingLeft: 20, lineHeight: 1.7 }}>{result.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
          {result.success?.length > 0 && <p className="tiny muted">It knows the post worked when the page says: {result.success.slice(0, 2).map((t) => `"${t}"`).join(', ')}</p>}
          <p className="tiny muted">{result.hindsight ? 'Saved to its memory (Hindsight).' : 'Saved on this computer. Its long-term memory (Hindsight) is off, so the lesson will be added when it starts.'}</p>
        </section>
      )}
      {result?.learnedOld !== undefined && <p className="small">{result.learnedOld ? `Learned ${result.learnedOld} new lesson${result.learnedOld === 1 ? '' : 's'} from past posts.` : 'No new past posts to learn from.'}</p>}

      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="inline between" style={{ padding: '12px 20px', gap: 10, flexWrap: 'wrap' }}>
          <strong className="small">What your AI has learned ({lessons.length})</strong>
          <div className="inline" style={{ gap: 8 }}>
            <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ minHeight: 34 }}>
              <option value="">All sites</option>
              {SITES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
            <button type="button" className="btn btn-sm" disabled={!!busy} onClick={learnOld}>{busy === 'learn' ? 'Learning…' : 'Learn from past posts'}</button>
          </div>
        </div>
        {lessons.length === 0
          ? <p className="tiny muted" style={{ padding: '0 20px 16px' }}>Nothing yet. Teach it a post above. Every automatic post adds a lesson here too.</p>
          : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {lessons.map((l, i) => (
                <li key={i} style={{ padding: '12px 20px', borderTop: '1px solid var(--border-soft)' }}>
                  <div className="inline" style={{ gap: 8, marginBottom: 4 }}>
                    <span className="pill">{nameOf(l.site)}</span>
                    <span className="pill" style={l.kind === 'manual' ? { background: 'var(--accent-soft)', color: 'var(--accent-ink)' } : undefined}>{l.kind === 'manual' ? 'You showed it' : 'From an automatic post'}</span>
                    <span className="pill" style={{ color: l.ok ? 'var(--accent-ink)' : 'var(--danger-ink, #b91c1c)' }}>{l.ok ? 'Worked' : 'Failed'}</span>
                    <span className="tiny muted">{new Date(l.at).toLocaleString()}</span>
                  </div>
                  <pre className="tiny" style={{ whiteSpace: 'pre-wrap', margin: 0, fontFamily: 'inherit', lineHeight: 1.5 }}>{l.text}</pre>
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  );
}
