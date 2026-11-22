// Elliot (Researcher): ask a question; Elliot searches arXiv, Semantic Scholar, PubMed, Crossref, GitHub and
// Wikipedia for real, answers only from what he found, and cites each claim [1], [2]… with the links listed.
// Google Scholar has no API, so it's offered as a search link and in his Site tabs.
import { useEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { useStore } from '../store.jsx';
import { Bubble } from './BetLines.jsx';

export const SOURCES = [
  { id: 'arxiv', name: 'arXiv' }, { id: 'semanticscholar', name: 'Semantic Scholar' }, { id: 'pubmed', name: 'PubMed' },
  { id: 'crossref', name: 'Journals (Crossref)' }, { id: 'github', name: 'GitHub' }, { id: 'wikipedia', name: 'Wikipedia' },
];
/** Searches on each site (work in any mode, no key) */
export const searchLinks = (q) => [
  ['Google Scholar', `https://scholar.google.com/scholar?q=${encodeURIComponent(q)}`],
  ['arXiv', `https://arxiv.org/search/?searchtype=all&query=${encodeURIComponent(q)}`],
  ['Semantic Scholar', `https://www.semanticscholar.org/search?q=${encodeURIComponent(q)}`],
  ['PubMed', `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(q)}`],
  ['GitHub', `https://github.com/search?type=repositories&q=${encodeURIComponent(q)}`],
  ['Wikipedia', `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`],
];

/** Text with [n] turned into links to source n. */
export function Cited({ text, sources }) {
  const byN = new Map((sources || []).map((s) => [s.n, s]));
  return String(text).split(/(\[\d+\])/g).map((part, i) => {
    const n = Number(part.match(/^\[(\d+)\]$/)?.[1]);
    const s = n && byN.get(n);
    return s ? <a key={i} href={s.url} target="_blank" rel="noreferrer" title={s.title} style={{ fontWeight: 600, textDecoration: 'none' }}>[{n}]</a> : part;
  });
}

/** Sources Elliot cited come first; the others are tucked under "Also found". */
function SourceList({ m }) {
  const used = new Set([...String(m.content).matchAll(/\[(\d+)\]/g)].map((x) => Number(x[1])));
  const cited = m.sources.filter((s) => used.has(s.n));
  const rest = m.sources.filter((s) => !used.has(s.n));
  const [more, setMore] = useState(!cited.length);
  const row = (s) => (
    <li key={s.n} className="inline" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)' }}>
                        <strong className="small" style={{ minWidth: 26 }}>[{s.n}]</strong>
                        <span className="stack" style={{ '--gap': '3px', minWidth: 0 }}>
                          <a href={s.url} target="_blank" rel="noreferrer" className="small" style={{ fontWeight: 600 }}>{s.title}</a>
                          <span className="tiny muted">{[s.source, s.kind, s.year, s.authors].filter(Boolean).join(' · ')}</span>
                          {s.snippet && <span className="tiny ink2" style={{ lineHeight: 1.45 }}>{s.snippet.length > 260 ? `${s.snippet.slice(0, 260)}…` : s.snippet}</span>}
                          <span className="tiny muted" style={{ wordBreak: 'break-all' }}>{s.url}</span>
                        </span>
                      </li>
  );
  return (
    <div className="stack" style={{ '--gap': '8px' }}>
      {cited.length > 0 && <span className="label-caps">Sources cited</span>}
      <ol aria-label="Sources" className="stack" style={{ '--gap': '8px', listStyle: 'none', margin: 0, padding: 0 }}>
        {cited.map(row)}
        {more && rest.map(row)}
      </ol>
      {rest.length > 0 && cited.length > 0 && <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setMore(!more)}>{more ? 'Hide' : 'Show'} {rest.length} more found (not used in the answer)</button>}
    </div>
  );
}

const citeLine = (s) => `[${s.n}] ${s.authors ? `${s.authors}. ` : ''}${s.title}${s.year ? ` (${s.year})` : ''}. ${s.source}. ${s.url}`;

export default function ResearchChat() {
  const { actions } = useStore();
  const live = !api.usingMockData;
  const [on, setOn] = useState(SOURCES.map((s) => s.id));
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Elliot. Ask me a research question, like “what does research say about 4-day work weeks and productivity?”. I search papers, code and reference sites, and every point I make links to its source.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);
  const toggle = (id) => setOn((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy || !on.length) return;
    setText('');
    const history = msgs.filter((m) => m.role !== 'error').slice(1).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    try {
      if (live) {
        const r = await api.askResearch({ question: q, history, sources: on });
        setMsgs((m) => [...m, { role: 'assistant', content: r.text, by: r.by, sources: r.sources, failed: r.failed, query: r.query || q }]);
      } else {
        await new Promise((r) => setTimeout(r, 400));
        setMsgs((m) => [...m, { role: 'assistant', sample: true, query: q, sources: [],
          content: 'In sample mode I can’t search for real, so I won’t make up papers. Start the backend (npm run app) and I’ll search arXiv, Semantic Scholar, PubMed, journals, GitHub and Wikipedia, and cite every point. Meanwhile, here are searches for your question on each site:' }]);
      }
    } catch (x) {
      setMsgs((m) => [...m, { role: 'error', content: x.message }]);
    } finally { setBusy(false); }
  };

  const copy = async (m) => {
    const t = `${m.content}\n\nSources:\n${(m.sources || []).map(citeLine).join('\n')}`;
    try { await navigator.clipboard.writeText(t); } catch { window.prompt('Copy:', t); }
  };

  return (
    <section aria-labelledby="rs-h" className="card">
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="rs-h" className="h2">Research</h2>
          <span className="small muted">Every answer comes with its sources and links. Elliot only says what the sources say.</span>
        </div>
      </div>
      <div role="group" aria-label="Where to search" className="inline" style={{ gap: 6, padding: '12px 24px', borderBottom: '1px solid var(--border-soft)' }}>
        <span className="tiny muted" style={{ marginRight: 4 }}>Search:</span>
        {SOURCES.map((s) => <button key={s.id} type="button" className="chip chip-sm" aria-pressed={on.includes(s.id)} onClick={() => toggle(s.id)}>{s.name}</button>)}
      </div>
      <div className="stack" style={{ padding: '16px 24px', '--gap': '14px', maxHeight: 640, overflowY: 'auto' }} aria-live="polite">
        {msgs.map((m, i) => (
          <Bubble key={i} m={m.sources ? { ...m, content: <Cited text={m.content} sources={m.sources} /> } : m} who="Elliot">
            {m.role === 'assistant' && m.query && (
              <div className="stack" style={{ '--gap': '8px', width: '100%' }}>
                {m.sources?.length > 0 && <SourceList m={m} />}
                {m.failed?.length > 0 && <span className="tiny" style={{ color: 'var(--warn-ink)' }}>Didn’t answer this time: {m.failed.join('; ')}</span>}
                <div className="inline" style={{ gap: 6 }}>
                  <span className="tiny muted">Search further:</span>
                  {searchLinks(m.query).map(([name, url]) => <a key={name} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={url} target="_blank" rel="noreferrer">{name}</a>)}
                </div>
                {m.sources?.length > 0 && (
                  <div className="inline" style={{ gap: 6 }}>
                    <button type="button" className="btn btn-sm" onClick={() => copy(m)}>Copy with sources</button>
                    <button type="button" className="btn btn-sm btn-ghost" disabled={m.queued} onClick={() => { actions.addTasks([{ memberId: 'elliot', title: `Write a full research brief: ${m.query.slice(0, 80)}`, source: 'you' }]); setMsgs((all) => all.map((x) => (x === m ? { ...x, queued: true } : x))); }}>
                      {m.queued ? 'In Elliot’s task queue' : 'Ask for a full brief'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </Bubble>
        ))}
        {busy && <span className="small muted">Elliot is searching {on.length} sources…</span>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
        <input className="input" aria-label="Ask Elliot a research question" placeholder="e.g. What does research say about 4-day work weeks?" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy || !on.length}>Research</button>
      </form>
      {live && <MoreSearches />}
    </section>
  );
}

// Without an account GitHub allows 10 searches a minute and Semantic Scholar shares one limit with everyone.
// Signing in (Site tabs) is for you; these keys are what lift the limits for Elliot's searches.
const KEYS = [
  { id: 'github', name: 'GitHub token', how: 'Sign in on Elliot’s GitHub Site tab, then make a token: Settings → Developer settings → Fine-grained tokens → Generate. It needs no permissions (public repositories only).', make: 'https://github.com/settings/personal-access-tokens/new', ph: 'github_pat_…' },
  { id: 'semanticscholar', name: 'Semantic Scholar key', how: 'Free: ask for one on Semantic Scholar’s API page. Without it, searches share a limit with everyone and are often busy.', make: 'https://www.semanticscholar.org/product/api', ph: 'Your Semantic Scholar key' },
];
function MoreSearches() {
  const [st, setSt] = useState(null);
  const [val, setVal] = useState({});
  const [err, setErr] = useState('');
  useEffect(() => { api.getResearchKeys().then(setSt).catch(() => {}); }, []);
  if (!st) return null;
  const save = async (id) => { setErr(''); try { setSt(await api.saveResearchKey(id, val[id])); setVal((v) => ({ ...v, [id]: '' })); } catch (e) { setErr(e.message); } };
  return (
    <details style={{ borderTop: '1px solid var(--border-soft)', padding: '12px 24px 16px' }}>
      <summary className="small" style={{ cursor: 'pointer', fontWeight: 600 }}>
        More searches per minute {st.github || st.semanticscholar ? `(${[st.github && `GitHub${st.githubUser ? `: ${st.githubUser}` : ''}`, st.semanticscholar && 'Semantic Scholar'].filter(Boolean).join(', ')} connected)` : '(optional)'}
      </summary>
      <div className="stack" style={{ '--gap': '14px', marginTop: 12 }}>
        {KEYS.map((k) => (
          <div key={k.id} className="stack" style={{ '--gap': '6px' }}>
            <span className="small"><strong>{k.name}</strong> {st[k.id] ? <span className="pill tone-accent">Connected</span> : null}</span>
            <span className="tiny muted" style={{ lineHeight: 1.45 }}>{k.how} <a href={k.make} target="_blank" rel="noreferrer">Open the page</a></span>
            {st[k.id]
              ? <button type="button" className="btn btn-sm btn-ghost btn-text-danger" style={{ alignSelf: 'flex-start' }} onClick={async () => setSt(await api.removeResearchKey(k.id))}>Remove</button>
              : <div className="inline" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <input className="input" type="password" autoComplete="off" aria-label={k.name} placeholder={k.ph} value={val[k.id] || ''} onChange={(e) => setVal((v) => ({ ...v, [k.id]: e.target.value }))} />
                  <button type="button" className="btn btn-primary btn-sm" disabled={!val[k.id]?.trim()} onClick={() => save(k.id)}>Save</button>
                </div>}
          </div>
        ))}
        {err && <span role="alert" className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
      </div>
    </details>
  );
}
