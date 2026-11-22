import { useEffect, useRef, useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { Link } from '../router.jsx';
import * as api from '../api/client.js';
import { HIRING_APPS, MANUAL_BOARDS } from '../data/mockData.js';
import { Icon, PageHeader, Toggle } from '../components/ui.jsx';
import KeysForm from '../components/KeysForm.jsx';

export const STAGE = {
  new: { label: 'New', tone: 'gray' },
  screening: { label: 'AI is reading', tone: 'blue' },
  review: { label: 'Needs your review', tone: 'warn' },
  prime: { label: 'Meets requirements', tone: 'accent' },
  scheduled: { label: 'Interview booked', tone: 'accent' },
  interviewed: { label: 'Interviewed', tone: 'purple' },
  offer: { label: 'Offer sent', tone: 'purple' },
  hired: { label: 'Hired', tone: 'accent' },
  declined: { label: 'Not moving forward', tone: 'gray' },
};

export const CAREERS_URL = 'yourbusiness.[product].com/careers';

function Modal({ labelledBy, onClose, children, width = 560 }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement;
    ref.current?.querySelector('input, select, textarea')?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={labelledBy} className="modal stack" style={{ '--gap': '18px', maxWidth: width }}>{children}</div>
    </div>
  );
}
export { Modal };

export default function Hiring() {
  const { state, actions } = useStore();
  const { jobs, candidates, hiringApps, hiringSettings: hs, team } = state;
  const [editing, setEditing] = useState(null); // null | 'new' | job
  const [connecting, setConnecting] = useState(null);
  const [notice, setNotice] = useState('');
  const flash = (m) => { setNotice(m); setTimeout(() => setNotice(''), 4000); };
  const hasHR = team.some((m) => m.roleId === 'hr');
  const count = (jobId, stages) => candidates.filter((c) => c.jobId === jobId && (!stages || stages.includes(c.stage))).length;

  return (
    <>
      <PageHeader title="Hiring" sub="Post jobs, and your AI recruiter reads every application, checks it against your requirements and books interviews with the people who meet them. You make every hiring decision.">
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" size={16} strokeWidth={2.5} />Post a job</button>
      </PageHeader>

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>
        {notice && <Icon name="check" size={14} strokeWidth={3} />}{notice}
      </div>

      {!hasHR && (
        <div className="card card-pad inline between">
          <span className="small ink2">Hire an <strong>HR &amp; Recruiting Coordinator</strong> to run this for you: posting, replying to applicants, screening and booking interviews.</span>
          <Link to="hire" className="btn btn-sm btn-primary">Hire an HR Coordinator</Link>
        </div>
      )}

      <section aria-labelledby="jobs-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="jobs-h" className="h2">Jobs</h2>
        {jobs.length === 0 && <div className="card empty"><span className="h3">No jobs yet</span><button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>Post your first job</button></div>}
        <div className="grid-auto" style={{ '--min': '320px', gap: 16 }}>
          {jobs.map((j) => (
            <article key={j.id} className="card stack" style={{ padding: 20, '--gap': '12px' }}>
              <div className="inline between" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 12 }}>
                <div className="stack" style={{ '--gap': '2px' }}>
                  <Link to="job" param={j.id} className="h3" style={{ color: 'var(--ink)', textDecoration: 'none' }}>{j.title}</Link>
                  <span className="tiny muted">{j.location} · {j.type} · {j.pay}</span>
                </div>
                <span className={`pill tone-${j.status === 'open' ? 'accent' : j.status === 'draft' ? 'warn' : 'gray'}`}>{j.status === 'open' ? 'Open' : j.status === 'draft' ? 'Draft' : 'Closed'}</span>
              </div>
              {j.status === 'draft' ? (
                <span className="small muted">Not posted yet.</span>
              ) : (
                <div className="inline" style={{ gap: 16 }}>
                  <span className="small"><strong>{count(j.id)}</strong> <span className="muted">applied</span></span>
                  <span className="small"><strong>{count(j.id, ['prime', 'scheduled'])}</strong> <span className="muted">meet requirements</span></span>
                  <span className="small" style={{ color: count(j.id, ['review']) ? 'var(--warn-ink)' : undefined }}><strong>{count(j.id, ['review'])}</strong> <span className={count(j.id, ['review']) ? '' : 'muted'}>need you</span></span>
                  <span className="small"><strong>{count(j.id, ['scheduled'])}</strong> <span className="muted">interviews</span></span>
                </div>
              )}
              <div className="inline" style={{ gap: 8, marginTop: 'auto' }}>
                {j.status === 'draft'
                  ? <button type="button" className="btn btn-sm btn-primary" onClick={() => setEditing(j)}>Finish &amp; post</button>
                  : <Link to="job" param={j.id} className="btn btn-sm">See applicants</Link>}
                {j.posted && <span className="tiny muted">Posted {j.posted}</span>}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="where-h" className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head"><h2 id="where-h" className="h2">Where your jobs get posted</h2></div>
        <div className="card-row">
          <span aria-hidden="true" className="avatar tone-accent" style={{ width: 40, height: 40, borderRadius: 10 }}><Icon name="file" /></span>
          <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 240px' }}>
            <span className="h3">Your careers page</span>
            <span className="tiny muted">{CAREERS_URL} · set up so jobs show in Google’s job search, and Indeed can find them too</span>
          </div>
          <span className="pill tone-accent"><span className="dot" />Always on</span>
        </div>
        {HIRING_APPS.map((a) => {
          const acc = hiringApps[a.id];
          return (
            <div key={a.id} className="card-row">
              <span aria-hidden="true" className={`avatar tone-${a.tone}`} style={{ width: 40, height: 40, borderRadius: 10, fontSize: 14 }}>{a.short}</span>
              <div className="stack grow" style={{ '--gap': '2px', flex: '1 1 240px' }}>
                <span className="h3">{a.name}</span>
                <span className="tiny muted">{acc ? `${acc.account} · connected ${acc.since}` : 'Hiring software'} · posts to {a.postsTo}</span>
              </div>
              {acc
                ? <><span className="pill tone-accent"><span className="dot" />Connected</span><button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={() => { actions.disconnectHiringApp(a.id); flash(`${a.name} disconnected.`); }}>Disconnect</button></>
                : <button type="button" className="btn btn-sm" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={() => setConnecting(a)}>Connect</button>}
            </div>
          );
        })}
        <div className="card-row" style={{ background: 'var(--surface-2)' }}>
          <span className="small ink2" style={{ lineHeight: 1.5 }}>
            <strong>{MANUAL_BOARDS.map((b) => b.name).join(', ')}:</strong> these sites don’t allow app connections. After you approve a post, the <a href="#/agent">browser agent</a> can post it from your own logged-in account, or you can copy and paste it from the job’s page.
          </span>
        </div>
      </section>

      <section aria-labelledby="fair-h" className="card card-pad stack" style={{ '--gap': '14px' }}>
        <div className="stack" style={{ '--gap': '4px' }}>
          <h2 id="fair-h" className="h2">Fair hiring rules</h2>
          <span className="small muted">Laws on using AI in hiring are growing (for example New York City, Illinois, Colorado and the EU). These keep a person in charge of every decision. Check your local rules with an employment lawyer.</span>
        </div>
        <div className="grid-auto" style={{ '--min': '300px', gap: 12 }}>
          <Locked title="The AI never turns anyone down" desc="Applicants who miss a requirement, or where it’s unclear, go to you. Only a person can mark someone “not moving forward”." />
          <Locked title="Only your requirements are checked" desc="The AI checks the must-haves you wrote, and nothing else. It never considers age, gender, race, religion, disability, or anything like them." />
          <Locked title="Every result is saved with its reason" desc="Each check shows the line from the resume or answer it’s based on, so you can review it, and so can an auditor." />
          <Setting title="Tell applicants that AI helps review applications" desc="Adds a short line to each job post and to the first reply." checked={hs.tellCandidates} onChange={(v) => actions.setHiringSettings({ ...hs, tellCandidates: v })} />
          <Setting title="Hide names while screening" desc="Shows “Applicant 1, 2, 3…” until you open someone, to reduce bias." checked={hs.blind} onChange={(v) => actions.setHiringSettings({ ...hs, blind: v })} />
          <label className="soft-box stack" style={{ '--gap': '6px', padding: 14 }}>
            <span className="small" style={{ fontWeight: 600 }}>First reply to new applicants</span>
            <select className="select" style={{ minHeight: 36 }} value={hs.replyWithin} onChange={(e) => actions.setHiringSettings({ ...hs, replyWithin: e.target.value })}>
              <option value="hour">Within an hour (business hours)</option>
              <option value="day">Same day</option>
              <option value="off">Don’t reply automatically</option>
            </select>
          </label>
        </div>
      </section>

      {editing && (
        <JobForm job={editing === 'new' ? null : editing} connectedApps={Object.keys(hiringApps)} onClose={() => setEditing(null)}
          onSave={(job, publish) => {
            const data = { ...job, status: publish ? 'open' : 'draft', posted: publish ? (editing !== 'new' && editing.posted) || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : null };
            if (editing === 'new') actions.addJob(data); else actions.updateJob(editing.id, data);
            setEditing(null);
            flash(publish ? `“${job.title}” is posted. Your AI recruiter will reply to applicants and book interviews.` : 'Draft saved.');
          }} />
      )}

      {connecting && (
        <Modal labelledBy="ha-h" onClose={() => setConnecting(null)}>
          <div className="inline between" style={{ flexWrap: 'nowrap' }}>
            <h2 id="ha-h" style={{ font: '600 22px var(--display)' }}>Connect {connecting.name}</h2>
            <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={() => setConnecting(null)}><Icon name="close" /></button>
          </div>
          <span className="small muted">Your AI recruiter will post jobs and read applicants in {connecting.name}, which sends your jobs to {connecting.postsTo}.</span>
          <KeysForm guide={{ ...connecting, time: 'About 2 minutes' }} platformName={connecting.name}
            onSubmit={async (keys) => {
              try { await api.connectHiringApp(connecting.id, keys); } catch { return; }
              actions.connectHiringApp(connecting.id, { account: keys.subdomain ? `${keys.subdomain}.${connecting.id}.com` : connecting.name, since: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) });
              flash(`${connecting.name} is connected.`); setConnecting(null);
            }} />
        </Modal>
      )}
    </>
  );
}

function Locked({ title, desc }) {
  return (
    <div className="soft-box stack" style={{ '--gap': '4px', padding: 14 }}>
      <span className="inline small" style={{ fontWeight: 600, gap: 6 }}><Icon name="check" size={14} strokeWidth={3} color="var(--accent)" />{title}<span className="pill tone-gray" style={{ marginLeft: 'auto' }}>Always on</span></span>
      <span className="tiny ink2" style={{ lineHeight: 1.5 }}>{desc}</span>
    </div>
  );
}

function Setting({ title, desc, checked, onChange }) {
  return (
    <div className="soft-box inline" style={{ padding: '8px 14px', gap: 8, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
      <div className="stack grow" style={{ '--gap': '4px', paddingTop: 6 }}>
        <span className="small" style={{ fontWeight: 600 }}>{title}</span>
        <span className="tiny ink2" style={{ lineHeight: 1.5 }}>{desc}</span>
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

// AI-written starting point (sample mode). With a backend, api.draftJob() returns the real draft.
function sampleDraft(title) {
  return {
    description: `We’re hiring a ${title} to join our team at [Business name].\n\nWhat you’ll do:\n• [Main responsibility]\n• [Second responsibility]\n• [Third responsibility]\n\nWhat we offer:\n• [Pay and benefits]\n• [Schedule]\n• A friendly, supportive team`,
    mustHaves: [{ id: newId('m'), text: '[Years] of experience as a ' + title }, { id: newId('m'), text: 'Available [days and hours]' }],
    niceToHaves: ['[Helpful but not required skill]'],
  };
}

function ListEditor({ label, items, onChange, placeholder, hint }) {
  const [draft, setDraft] = useState('');
  const add = () => { if (draft.trim()) { onChange([...items, draft.trim()]); setDraft(''); } };
  return (
    <div className="stack" style={{ '--gap': '6px' }}>
      <span className="field-label">{label}</span>
      {hint && <span className="tiny muted" style={{ lineHeight: 1.45 }}>{hint}</span>}
      {items.map((t, i) => (
        <div key={i} className="inline" style={{ flexWrap: 'nowrap', gap: 6 }}>
          <input className="input" style={{ minHeight: 36 }} aria-label={`${label} ${i + 1}`} value={t} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" className="btn btn-sm btn-ghost" aria-label={`Remove ${t}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button>
        </div>
      ))}
      <div className="inline" style={{ flexWrap: 'nowrap', gap: 6 }}>
        <input className="input" style={{ minHeight: 36 }} placeholder={placeholder} aria-label={`Add to ${label}`} value={draft}
          onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
        <button type="button" className="btn btn-sm btn-dashed" onClick={add} disabled={!draft.trim()}>Add</button>
      </div>
    </div>
  );
}

export function JobForm({ job, connectedApps, onClose, onSave }) {
  const [f, setF] = useState(() => ({
    title: '', location: '', type: 'Full-time', pay: '', description: '',
    niceToHaves: [], postedTo: ['careers', ...connectedApps],
    interview: { length: 30, mode: 'Video call', with: 'You (Owner)', autoSchedule: true },
    ...(job || {}),
    mustHaves: (job?.mustHaves || []).map((m) => m.text),
  }));
  const [drafting, setDrafting] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setIv = (k, v) => setF({ ...f, interview: { ...f.interview, [k]: v } });
  const togglePost = (id, on) => setF({ ...f, postedTo: on ? [...new Set([...f.postedTo, id])] : f.postedTo.filter((x) => x !== id) });
  const canPublish = f.title.trim() && f.location.trim() && f.pay.trim() && f.description.trim() && f.mustHaves.length > 0;

  const writeIt = async () => {
    if (!f.title.trim()) return;
    setDrafting(true);
    try {
      const d = (await api.draftJob({ title: f.title.trim() })) || sampleDraft(f.title.trim());
      setF({ ...f, description: d.description, mustHaves: (d.mustHaves || []).map((m) => m.text || m), niceToHaves: d.niceToHaves || [] });
    } catch { /* keep what they typed */ }
    setDrafting(false);
  };

  const save = (publish) => {
    const oldIds = Object.fromEntries((job?.mustHaves || []).map((m) => [m.text, m.id]));
    onSave({ ...f, title: f.title.trim(), mustHaves: f.mustHaves.filter((t) => t.trim()).map((t) => ({ id: oldIds[t] || newId('m'), text: t.trim() })) }, publish);
  };

  return (
    <Modal labelledBy="jf-h" onClose={onClose} width={680}>
      <div className="inline between" style={{ flexWrap: 'nowrap' }}>
        <h2 id="jf-h" style={{ font: '600 22px var(--display)' }}>{job ? 'Edit job' : 'Post a job'}</h2>
        <button type="button" className="btn btn-sm btn-ghost" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>

      <div className="row" style={{ gap: 12 }}>
        <div className="field" style={{ flex: '2 1 240px' }}><label htmlFor="jf-t">Job title</label><input id="jf-t" className="input" placeholder="Front Desk Coordinator" value={f.title} onChange={set('title')} /></div>
        <div className="field" style={{ flex: '1 1 140px' }}><label htmlFor="jf-ty">Type</label>
          <select id="jf-ty" className="select" value={f.type} onChange={set('type')}>{['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship'].map((t) => <option key={t}>{t}</option>)}</select>
        </div>
      </div>
      <div className="row" style={{ gap: 12 }}>
        <div className="field" style={{ flex: '2 1 240px' }}><label htmlFor="jf-l">Location</label><input id="jf-l" className="input" placeholder="City, State · or Remote" value={f.location} onChange={set('location')} /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="jf-p">Pay range</label><input id="jf-p" className="input" placeholder="$20–$24 / hour" value={f.pay} onChange={set('pay')} /></div>
      </div>
      <span className="tiny muted" style={{ marginTop: -10 }}>Many states require the pay range in job posts. Indeed and Google also show posts with pay higher.</span>

      <div className="field">
        <div className="inline between"><label htmlFor="jf-d" className="field-label">Job description</label>
          <button type="button" className="btn btn-sm" disabled={!f.title.trim() || drafting} onClick={writeIt}><Icon name="star" size={14} />{drafting ? 'Writing…' : 'Write it for me'}</button>
        </div>
        <textarea id="jf-d" className="textarea" rows={7} value={f.description} onChange={set('description')} placeholder="What the job is, what they’ll do, what you offer." />
      </div>

      <ListEditor label="Must-haves (the AI checks these)" items={f.mustHaves} onChange={(v) => setF({ ...f, mustHaves: v })}
        placeholder="e.g. Valid driver’s license" hint="Keep them about the job: skills, licenses, experience, schedule, location. Applicants who meet every one get interview times automatically. Everyone else goes to you." />
      <ListEditor label="Nice to have (helps rank, never required)" items={f.niceToHaves} onChange={(v) => setF({ ...f, niceToHaves: v })} placeholder="e.g. Speaks Spanish" />

      <div className="stack" style={{ '--gap': '6px' }}>
        <span className="field-label">Post to</span>
        <label className="inline small" style={{ gap: 10, minHeight: 30 }}><input type="checkbox" checked disabled style={{ width: 18, height: 18 }} />Your careers page + Google job search</label>
        {HIRING_APPS.filter((a) => connectedApps.includes(a.id)).map((a) => (
          <label key={a.id} className="inline small" style={{ gap: 10, minHeight: 30 }}>
            <input type="checkbox" checked={f.postedTo.includes(a.id)} onChange={(e) => togglePost(a.id, e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
            {a.name} <span className="muted">→ {a.postsTo}</span>
          </label>
        ))}
        {MANUAL_BOARDS.map((b) => (
          <label key={b.id} className="inline small" style={{ gap: 10, minHeight: 30 }}>
            <input type="checkbox" checked={f.postedTo.includes(b.id)} onChange={(e) => togglePost(b.id, e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
            {b.name} <span className="muted">(AI writes it, you paste it)</span>
          </label>
        ))}
      </div>

      <div className="stack" style={{ '--gap': '8px' }}>
        <span className="field-label">Interviews</span>
        <div className="row" style={{ gap: 12 }}>
          <label className="field" style={{ flex: '1 1 120px' }}><span className="tiny muted">Length</span>
            <select className="select" value={f.interview.length} onChange={(e) => setIv('length', Number(e.target.value))}>{[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select>
          </label>
          <label className="field" style={{ flex: '1 1 140px' }}><span className="tiny muted">How</span>
            <select className="select" value={f.interview.mode} onChange={(e) => setIv('mode', e.target.value)}>{['Phone call', 'Video call', 'In person'].map((m) => <option key={m}>{m}</option>)}</select>
          </label>
          <label className="field" style={{ flex: '1 1 160px' }}><span className="tiny muted">With</span>
            <input className="input" value={f.interview.with} onChange={(e) => setIv('with', e.target.value)} />
          </label>
        </div>
        <span className="inline small" style={{ gap: 4 }}>
          <Toggle checked={f.interview.autoSchedule} onChange={(v) => setIv('autoSchedule', v)} label="Book interviews automatically" />
          Book interviews automatically with applicants who meet every must-have
        </span>
        <span className="tiny muted">The AI offers times from the interviewer’s calendar, books the one they pick, and sends reminders.</span>
      </div>

      <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" className="btn" disabled={!f.title.trim()} onClick={() => save(false)}>Save draft</button>
        <button type="button" className="btn btn-primary" disabled={!canPublish} onClick={() => save(true)}>{job?.status === 'open' ? 'Save changes' : 'Post job'}</button>
      </div>
      {!canPublish && <span className="tiny muted" style={{ textAlign: 'right', marginTop: -10 }}>To post: add a title, location, pay range, description and at least one must-have.</span>}
    </Modal>
  );
}
