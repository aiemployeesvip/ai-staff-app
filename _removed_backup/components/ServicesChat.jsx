// Owen (Services Manager): describe a job, Owen gives search links to real directories (Yelp, Google Maps,
// Thumbtack, Angi, BBB, and profession-specific ones) plus how to vet and compare pros. With an AI connected
// he adds what to ask, how to check licenses, fair price factors and red flags. He never invents pros or quotes,
// and never books: that waits for your OK.
import { useEffect, useRef, useState } from 'react';
import * as api from '../api/client.js';
import { useStore } from '../store.jsx';
import { Bubble } from './BetLines.jsx';

// Directories with a reliable search URL. {q} = job, {loc} = city or ZIP.
const DIRECTORIES = [
  { name: 'Yelp', url: 'https://www.yelp.com/search?find_desc={q}&find_loc={loc}' },
  { name: 'Google Maps', url: 'https://www.google.com/maps/search/{q} {loc}' },
  { name: 'Thumbtack', url: 'https://www.thumbtack.com/search?query={q}' },
  { name: 'Angi', url: 'https://www.angi.com/' },
  { name: 'BBB', url: 'https://www.bbb.org/search?find_text={q}&find_loc={loc}' },
  { name: 'Nextdoor', url: 'https://nextdoor.com/' },
];
// Profession-specific directories, shown when the job matches.
const SPECIALS = [
  { re: /lawyer|attorney|legal|contract|lawsuit|will\b|estate/i, name: 'Avvo (lawyers)', url: 'https://www.avvo.com/search/lawyer_search?q={q}&loc={loc}' },
  { re: /doctor|dentist|physician|medical|clinic|checkup|dermatolog/i, name: 'Zocdoc (doctors)', url: 'https://www.zocdoc.com/search?q={q}' },
  { re: /therap|counsel|psycholog|mental health|anxiety/i, name: 'Psychology Today', url: 'https://www.psychologytoday.com/us/therapists?search={loc}' },
  { re: /design|logo|freelanc|developer|writer|marketing/i, name: 'Upwork', url: 'https://www.upwork.com/search/profiles/?q={q}' },
  { re: /design|logo|gig|voiceover|video edit/i, name: 'Fiverr', url: 'https://www.fiverr.com/search/gigs?query={q}' },
  { re: /contractor|remodel|renovat|kitchen|bathroom|interior/i, name: 'Houzz', url: 'https://www.houzz.com/professionals/query/{q}' },
  { re: /nanny|babysit|caregiver|senior care|pet sit|dog walk/i, name: 'Care.com', url: 'https://www.care.com/' },
];
const link = (tpl, job, loc) => tpl.replace('{q}', encodeURIComponent(job)).replace('{loc}', encodeURIComponent(loc || ''));

function linksFor(job, loc) {
  const out = DIRECTORIES.map((d) => ({ name: d.name, url: link(d.url, job, loc) }));
  for (const s of SPECIALS) if (s.re.test(job) && !out.some((o) => o.name === s.name)) out.push({ name: s.name, url: link(s.url, job, loc) });
  return out;
}

const SAMPLE_TIPS = [
  'Get 2–3 quotes before you pick anyone, and get them in writing.',
  'Check they’re licensed and insured for the work, and look them up on the BBB.',
  'Read the most recent reviews, not just the star rating.',
  'Red flags: no license, cash only, a large deposit up front, or pressure to decide today.',
];

export default function ServicesChat() {
  const { actions } = useStore();
  const live = !api.usingMockData;
  const [loc, setLoc] = useState(() => { try { return localStorage.getItem('owen-loc') || ''; } catch { return ''; } });
  const [msgs, setMsgs] = useState([{ role: 'assistant', content: 'Hi, I’m Owen. Tell me what you need done, like “find a plumber for a leaking sink” or “I need movers next month”. I’ll point you to the right directories and tell you how to compare and vet them. I never book anyone without your OK.' }]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [msgs.length]);
  const saveLoc = (v) => { setLoc(v); try { localStorage.setItem('owen-loc', v); } catch { /* fine */ } };

  const send = async (e) => {
    e.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setText('');
    const history = msgs.filter((m) => m.role !== 'error').slice(1).map((m) => ({ role: m.role, content: m.content }));
    setMsgs((m) => [...m, { role: 'user', content: q }]);
    setBusy(true);
    const links = linksFor(q, loc);
    try {
      if (live) {
        const r = await api.aiChat({ role: 'services', context: `Job: ${q}${loc ? `\nArea: ${loc}` : ''}`, messages: [...history, { role: 'user', content: q }].slice(-10) });
        setMsgs((m) => [...m, { role: 'assistant', content: r.text, by: r.by, links, job: q }]);
      } else {
        await new Promise((r) => setTimeout(r, 300));
        setMsgs((m) => [...m, { role: 'assistant', sample: true, job: q, links,
          content: `Here’s where to find and compare pros for “${q}”${loc ? ` near ${loc}` : ''}. A few things to check:\n- ${SAMPLE_TIPS.join('\n- ')}` }]);
      }
    } catch (x) {
      setMsgs((m) => [...m, { role: 'error', content: x.message }]);
    } finally { setBusy(false); }
  };

  return (
    <section aria-labelledby="sv-h" className="card">
      <div className="card-head">
        <div className="stack" style={{ '--gap': '2px' }}>
          <h2 id="sv-h" className="h2">Find a pro</h2>
          <span className="small muted">Owen finds options and tells you how to compare them. He never books without your OK.</span>
        </div>
        <label className="inline small" style={{ gap: 6 }}>
          Area
          <input className="input" style={{ width: 150, minHeight: 36 }} aria-label="Your city or ZIP" placeholder="City or ZIP" value={loc} onChange={(e) => saveLoc(e.target.value)} />
        </label>
      </div>
      <div className="stack" style={{ padding: '16px 24px', '--gap': '14px', maxHeight: 620, overflowY: 'auto' }} aria-live="polite">
        {msgs.map((m, i) => (
          <Bubble key={i} m={m} who="Owen">
            {m.links?.length > 0 && (
              <div className="stack" style={{ '--gap': '6px', width: '100%' }}>
                <span className="tiny muted">Search “{m.job}”{loc ? ` near ${loc}` : ''} at:</span>
                <div className="inline" style={{ gap: 6 }}>
                  {m.links.map((l) => <a key={l.name} className="chip chip-sm" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }} href={l.url} target="_blank" rel="noreferrer">{l.name}</a>)}
                </div>
                <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start' }} disabled={m.queued}
                  onClick={() => { actions.addTasks([{ memberId: 'owen', title: `Get 3 quotes: ${m.job.slice(0, 70)}`, source: 'you' }]); setMsgs((all) => all.map((x) => (x === m ? { ...x, queued: true } : x))); }}>
                  {m.queued ? 'In Owen’s task queue' : 'Ask Owen to collect 3 quotes'}
                </button>
              </div>
            )}
          </Bubble>
        ))}
        {busy && <span className="small muted">Owen is looking…</span>}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="inline" style={{ gap: 8, padding: '12px 24px 18px', flexWrap: 'nowrap' }}>
        <input className="input" aria-label="Tell Owen what you need" placeholder="e.g. find a plumber for a leaking sink" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Find</button>
      </form>
    </section>
  );
}
