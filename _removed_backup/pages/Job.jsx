import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import { Link } from '../router.jsx';
import { MANUAL_BOARDS } from '../data/mockData.js';
import { Icon, Tabs } from '../components/ui.jsx';
import { CAREERS_URL, JobForm, Modal, STAGE } from './Hiring.jsx';
import { ApproveDialog } from './BrowserAgent.jsx';

const AGENT_STATUS = {
  approval: ['Waiting for your OK', 'warn'], queued: ['Queued', 'gray'], running: ['Agent is posting…', 'blue'],
  'needs-you': ['Needs you', 'warn'], done: ['Posted ✓', 'accent'], failed: ['Couldn’t finish', 'danger'], stopped: ['Stopped', 'gray'],
};

const TABS = [
  { label: 'Needs your review', stages: ['review'] },
  { label: 'Meets requirements', stages: ['prime'] },
  { label: 'Interviews', stages: ['scheduled', 'interviewed', 'offer'] },
  { label: 'All applicants', stages: null },
  { label: 'Hired', stages: ['hired'] },
  { label: 'Not moving forward', stages: ['declined'] },
];
const CHECK = { yes: ['check', 'var(--accent)', 'Meets it'], no: ['close', 'var(--danger-ink)', 'Doesn’t show it'], unclear: ['next', 'var(--warn-ink)', 'Unclear'] };

// Next few weekday interview times (sample mode). With a backend these come from the interviewer's calendar.
function nextSlots() {
  const out = [];
  const d = new Date();
  while (out.length < 6) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    out.push(`${day} · 10:00 AM`, `${day} · 2:00 PM`);
  }
  return out.slice(0, 6);
}

function postText(job, tell) {
  return `${job.title} · ${job.type} · ${job.pay}\n${job.location}\n\n${job.description}\n\nMust have:\n${job.mustHaves.map((m) => `• ${m.text}`).join('\n')}${job.niceToHaves.length ? `\n\nNice to have:\n${job.niceToHaves.map((n) => `• ${n}`).join('\n')}` : ''}\n\nApply here: https://${CAREERS_URL}/${job.id}${tell ? '\n\nWe use an AI assistant to help review applications and schedule interviews. A person makes every hiring decision.' : ''}`;
}

export default function Job({ route }) {
  const { state, actions } = useStore();
  const { jobs, candidates, hiringApps, hiringSettings: hs } = state;
  const job = jobs.find((j) => j.id === route.param);
  const [tab, setTab] = useState(null);
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState('');
  const [agentDraft, setAgentDraft] = useState(null);

  const mine = job ? candidates.filter((c) => c.jobId === job.id) : [];
  const tabs = TABS.map((t) => ({ ...t, count: mine.filter((c) => !t.stages || t.stages.includes(c.stage)).length }));
  const activeTab = tab || (tabs[0].count ? tabs[0].label : 'All applicants');
  const current = tabs.find((t) => t.label === activeTab);
  const list = mine.filter((c) => !current.stages || current.stages.includes(c.stage));
  const sel = list.find((c) => c.id === selected) || list[0];
  const displayName = (c) => (hs.blind && c.id !== sel?.id ? `Applicant ${mine.indexOf(c) + 1}` : c.name);

  if (!job) {
    return <div className="card empty"><span className="h3">Job not found</span><Link to="hiring" className="btn">Back to hiring</Link></div>;
  }

  const manual = MANUAL_BOARDS.filter((b) => job.postedTo.includes(b.id));
  const copy = async (b) => {
    try { await navigator.clipboard.writeText(postText(job, hs.tellCandidates)); setCopied(b.id); setTimeout(() => setCopied(''), 2500); }
    catch { setCopied('fail'); }
  };

  return (
    <>
      <Link to="hiring" className="small" style={{ fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
        <Icon name="back" size={16} strokeWidth={2.5} />All jobs</Link>

      <header className="inline between" style={{ gap: 16, alignItems: 'flex-end' }}>
        <div className="stack" style={{ '--gap': '6px' }}>
          <h1 className="page-title">{job.title}</h1>
          <p className="page-sub">{job.location} · {job.type} · {job.pay}{job.posted ? ` · posted ${job.posted}` : ''}</p>
        </div>
        <div className="inline" style={{ gap: 10 }}>
          <a className="btn" href={`https://${CAREERS_URL}/${job.id}`} target="_blank" rel="noopener noreferrer">View post ↗</a>
          <button type="button" className="btn" onClick={() => setEditing(true)}>Edit</button>
          {job.status === 'open'
            ? <button type="button" className="btn btn-text-danger" onClick={() => actions.updateJob(job.id, { status: 'closed' })}>Close job</button>
            : <button type="button" className="btn btn-primary" onClick={() => actions.updateJob(job.id, { status: 'open' })}>{job.status === 'draft' ? 'Post job' : 'Reopen'}</button>}
        </div>
      </header>

      <div className="card card-pad inline" style={{ gap: 12, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="star" color="var(--accent)" style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span className="small ink2" style={{ lineHeight: 1.55 }}>
          <strong>How your AI recruiter handles this job:</strong> replies to every applicant, reads their resume and answers, and checks them against your {job.mustHaves.length} must-haves.
          {job.interview.autoSchedule ? ` People who meet all of them get ${job.interview.length}-minute ${job.interview.mode.toLowerCase()} times with ${job.interview.with} automatically.` : ' You choose who to invite.'}
          {' '}Anyone who misses one, or where it’s unclear, comes to you. It never turns anyone down.
        </span>
      </div>

      {manual.length > 0 && job.status === 'open' && (
        <section aria-label="Sites without an app connection" className="card card-pad stack" style={{ '--gap': '10px' }}>
          <span className="h3">Sites without an app connection</span>
          <span className="small muted">Have the browser agent post it from your own logged-in account after you approve it, or copy it and paste it yourself. Applicants are sent to your careers page, so your AI recruiter still handles them.</span>
          <div className="stack" style={{ '--gap': '8px' }}>
            {manual.map((b) => {
              const task = state.agentTasks.find((t) => t.jobId === job.id && t.site === b.id && t.status !== 'stopped');
              const st = task && AGENT_STATUS[task.status];
              return (
                <div key={b.id} className="inline" style={{ gap: 8, padding: '8px 8px 8px 14px', border: '1px solid var(--border)', borderRadius: 10 }}>
                  <strong className="small grow">{b.name}</strong>
                  {task ? (
                    <>
                      <span className={`pill tone-${st[1]}`}>{st[0]}</span>
                      {task.status === 'done' && task.proof?.url && <a className="btn btn-sm btn-ghost" href={task.proof.url} target="_blank" rel="noopener noreferrer">See post ↗</a>}
                      {['needs-you', 'approval', 'running', 'queued', 'failed'].includes(task.status) && <Link to="agent" className="btn btn-sm">Open task</Link>}
                    </>
                  ) : (
                    <button type="button" className="btn btn-sm btn-primary"
                      onClick={() => setAgentDraft({ site: b.id, jobId: job.id, kind: 'Job post', title: job.title, content: postText(job, hs.tellCandidates) })}>
                      Have the agent post it
                    </button>
                  )}
                  <button type="button" className="btn btn-sm" onClick={() => copy(b)}>{copied === b.id ? 'Copied ✓' : 'Copy post'}</button>
                  <a className="btn btn-sm btn-ghost" href={b.url} target="_blank" rel="noopener noreferrer">Open ↗</a>
                </div>
              );
            })}
          </div>
          {agentDraft && <ApproveDialog draft={agentDraft} onClose={() => setAgentDraft(null)} />}
          {copied === 'fail' && <span role="alert" className="tiny" style={{ color: 'var(--danger-ink)' }}>Your browser blocked copying. Open “View post” and copy from there.</span>}
        </section>
      )}

      <Tabs label="Applicants" value={activeTab} onChange={(t) => { setTab(t); setSelected(null); }} tabs={tabs.map((t) => ({ label: t.label, count: t.count }))} />

      {!sel ? (
        <div className="card empty">
          <Icon name="check" size={36} color="var(--accent)" />
          <span className="h3">{mine.length ? 'Nobody here right now' : 'No applicants yet'}</span>
          <span className="small muted">{mine.length ? 'Try another tab.' : 'They’ll show up here as soon as someone applies.'}</span>
        </div>
      ) : (
        <div className="row">
          <div className="card" style={{ flex: '1 1 300px', minWidth: 0, overflow: 'hidden' }}>
            {list.map((c) => (
              <button key={c.id} type="button" className="list-btn" aria-pressed={c.id === sel.id} onClick={() => setSelected(c.id)}>
                <span className="inline between tiny muted" style={{ width: '100%', fontWeight: 600 }}><span>{c.source}</span><span>Applied {c.applied}</span></span>
                <span style={{ fontWeight: 600 }}>{displayName(c)}</span>
                <span className={`pill tone-${STAGE[c.stage].tone}`}>{STAGE[c.stage].label}</span>
              </button>
            ))}
          </div>
          <Candidate key={sel.id} c={sel} job={job} />
        </div>
      )}

      {editing && (
        <JobForm job={job} connectedApps={Object.keys(hiringApps)} onClose={() => setEditing(false)}
          onSave={(data, publish) => { actions.updateJob(job.id, { ...data, status: publish ? 'open' : job.status === 'open' ? 'open' : 'draft' }); setEditing(false); }} />
      )}
    </>
  );
}

function Candidate({ c, job }) {
  const { actions } = useStore();
  const [showResume, setShowResume] = useState(false);
  const [booking, setBooking] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [sendNote, setSendNote] = useState(true);
  const [slot, setSlot] = useState('');
  useEffect(() => { setShowResume(false); }, [c.id]);
  const slots = nextSlots();
  const move = (stage, extra = {}) => actions.moveCandidate(c.id, { stage, ...extra });

  return (
    <article aria-labelledby="cand-h" className="card stack" style={{ flex: '2 1 500px', minWidth: 0, padding: 24, '--gap': '18px' }}>
      <div className="inline between" style={{ alignItems: 'flex-start', gap: 12 }}>
        <div className="stack" style={{ '--gap': '4px' }}>
          <span className="small muted">Applied {c.applied} via {c.source}</span>
          <h2 id="cand-h" style={{ font: '600 24px var(--display)' }}>{c.name}</h2>
        </div>
        <span className={`pill tone-${STAGE[c.stage].tone}`} style={{ fontSize: 13, padding: '5px 12px' }}>{STAGE[c.stage].label}</span>
      </div>

      {c.stage === 'screening' ? (
        <div className="soft-box small ink2">Your AI recruiter is reading this application now. It usually takes a minute.</div>
      ) : (
        <>
          <div className="soft-box stack" style={{ '--gap': '4px', padding: 16 }}>
            <span className="label-caps">AI summary</span>
            <span style={{ lineHeight: 1.5 }}>{c.summary}</span>
          </div>

          <div className="stack" style={{ '--gap': '8px' }}>
            <span className="label-caps">Your must-haves</span>
            {job.mustHaves.map((m) => {
              const [res, why] = c.checks[m.id] || ['unclear', 'Not checked yet'];
              const [icon, color, label] = CHECK[res];
              return (
                <div key={m.id} className="inline" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 10, padding: '10px 12px', border: '1px solid var(--border-soft)', borderRadius: 10 }}>
                  <Icon name={icon} size={16} strokeWidth={3} color={color} style={{ flex: '0 0 auto', marginTop: 2 }} />
                  <div className="stack grow" style={{ '--gap': '2px' }}>
                    <span className="small" style={{ fontWeight: 600 }}>{m.text}</span>
                    <span className="tiny ink2" style={{ lineHeight: 1.45 }}><span style={{ color, fontWeight: 600 }}>{label}.</span> {why}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {job.niceToHaves.length > 0 && (
            <div className="stack" style={{ '--gap': '6px' }}>
              <span className="label-caps">Nice to have</span>
              <div className="inline" style={{ gap: 6 }}>
                {job.niceToHaves.map((n) => <span key={n} className={`pill tone-${c.niceHits.includes(n) ? 'accent' : 'gray'}`}>{c.niceHits.includes(n) ? '✓ ' : ''}{n}</span>)}
              </div>
            </div>
          )}

          {c.resume && (
            <div className="stack" style={{ '--gap': '8px' }}>
              <button type="button" className="btn btn-sm btn-ghost" style={{ alignSelf: 'flex-start', paddingLeft: 0 }} aria-expanded={showResume} onClick={() => setShowResume(!showResume)}>
                <Icon name={showResume ? 'down' : 'next'} size={14} />{showResume ? 'Hide resume' : 'Show resume'}
              </button>
              {showResume && <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 16, lineHeight: 1.6, whiteSpace: 'pre-line' }} className="small">{c.resume}</div>}
            </div>
          )}
        </>
      )}

      {c.stage === 'scheduled' && (
        <div className="inline" style={{ gap: 10, padding: 14, borderRadius: 10, background: 'var(--accent-soft)', border: '1px solid var(--border)' }}>
          <Icon name="calendar" color="var(--accent)" />
          <span className="small"><strong>{c.interviewAt}</strong> · {job.interview.length}-minute {job.interview.mode.toLowerCase()} with {job.interview.with}. Reminders are set for both of you.</span>
        </div>
      )}
      {c.stage === 'prime' && c.invited && <div className="soft-box small ink2">{c.invited}. The AI books the time they pick.</div>}

      {/* Actions. Moving someone forward is always allowed; turning them down is a person's decision. */}
      <div className="inline" style={{ gap: 10 }}>
        {c.stage === 'review' && <button type="button" className="btn btn-primary" onClick={() => actions.inviteCandidate(c.id)}>Invite to interview</button>}
        {(c.stage === 'review' || c.stage === 'prime') && <button type="button" className="btn" onClick={() => setBooking(true)}>Pick a time for them</button>}
        {c.stage === 'scheduled' && <>
          <button type="button" className="btn btn-primary" onClick={() => move('interviewed')}>Mark interviewed</button>
          <button type="button" className="btn" onClick={() => setBooking(true)}>Reschedule</button>
        </>}
        {c.stage === 'interviewed' && <button type="button" className="btn btn-primary" onClick={() => move('offer')}>Make an offer</button>}
        {c.stage === 'offer' && <button type="button" className="btn btn-primary" onClick={() => move('hired')}>Mark hired 🎉</button>}
        {c.stage === 'declined' && <button type="button" className="btn" onClick={() => move('review')}>Reconsider</button>}
        {!['declined', 'hired', 'screening'].includes(c.stage) && <button type="button" className="btn btn-text-danger" onClick={() => setDeclining(true)}>Not moving forward</button>}
      </div>

      {booking && (
        <Modal labelledBy="bk-h" onClose={() => setBooking(false)} width={440}>
          <h2 id="bk-h" style={{ font: '600 22px var(--display)' }}>Book an interview with {c.name}</h2>
          <span className="small muted">{job.interview.length} minutes · {job.interview.mode} · with {job.interview.with}. Times come from the interviewer’s calendar.</span>
          <div role="radiogroup" aria-label="Interview time" className="stack" style={{ '--gap': '6px' }}>
            {slots.map((s) => (
              <label key={s} className="inline small" style={{ gap: 10, minHeight: 40, padding: '0 12px', border: `1px solid ${slot === s ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 10, background: slot === s ? 'var(--accent-soft)' : undefined, cursor: 'pointer' }}>
                <input type="radio" name="slot" checked={slot === s} onChange={() => setSlot(s)} style={{ accentColor: 'var(--accent)' }} />{s}
              </label>
            ))}
          </div>
          <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={() => setBooking(false)}>Cancel</button>
            <button type="button" className="btn btn-primary" disabled={!slot} onClick={() => { move('scheduled', { interviewAt: slot }); setBooking(false); }}>Book &amp; send invite</button>
          </div>
        </Modal>
      )}

      {declining && (
        <Modal labelledBy="dc-h" onClose={() => setDeclining(false)} width={460}>
          <h2 id="dc-h" style={{ font: '600 22px var(--display)' }}>Not moving forward with {c.name}?</h2>
          <span className="small ink2" style={{ lineHeight: 1.5 }}>This is your decision and it’s saved in the audit log. You can reconsider later.</span>
          <label className="inline small" style={{ gap: 10 }}>
            <input type="checkbox" checked={sendNote} onChange={(e) => setSendNote(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
            Send them a kind “thank you, we’ve chosen other candidates” note
          </label>
          <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn" onClick={() => setDeclining(false)}>Cancel</button>
            <button type="button" className="btn btn-danger" onClick={() => { actions.declineCandidate(c.id, sendNote); setDeclining(false); }}>Not moving forward</button>
          </div>
        </Modal>
      )}
    </article>
  );
}
