import { useState } from 'react';
import { useStore, newId } from '../store.jsx';
import { Link } from '../router.jsx';
import { TASK_KEYWORDS } from '../data/mockData.js';
import { Avatar, Icon, PageHeader, Pill, Progress, StatusPill, Toggle } from '../components/ui.jsx';

const SOURCE = {
  you: { label: 'You asked', tone: 'blue' },
  default: { label: 'Default action', tone: 'purple' },
  role: { label: 'Regular duty', tone: 'gray' },
};

// Turn the typed to-do list into one task per line ("- ", "1. ", "[ ] " are stripped).
function parseLines(text) {
  return text.split('\n')
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)]|\[\s?\])\s*/, '').trim())
    .filter(Boolean);
}

// Pick who should do a task: an @name in the text wins, then role keywords,
// then whoever (not paused) has the shortest queue.
function autoAssign(title, team, tasks) {
  const lower = title.toLowerCase();
  const mentioned = team.find((m) => lower.includes('@' + m.name.toLowerCase()));
  if (mentioned) return mentioned.id;
  let best = null; let bestScore = 0;
  for (const m of team) {
    const score = (TASK_KEYWORDS[m.id] || []).filter((k) => lower.includes(k)).length;
    if (score > bestScore) { best = m.id; bestScore = score; }
  }
  if (best) return best;
  const open = (id) => tasks.filter((t) => t.memberId === id && t.status !== 'done').length;
  const pool = team.filter((m) => m.status !== 'paused');
  return [...(pool.length ? pool : team)].sort((a, b) => open(a.id) - open(b.id))[0]?.id;
}

const cleanTitle = (t) => t.replace(/@\w+\s*/g, '').trim() || t;

export default function Tasks({ route }) {
  const { state, actions } = useStore();
  const { team, tasks, defaultActions, pausedAll } = state;
  const name = (id) => team.find((m) => m.id === id)?.name || 'Auto';

  const [text, setText] = useState('');
  const [assignTo, setAssignTo] = useState(() => {
    const m = route?.query.get('member');
    return m && team.some((t) => t.id === m) ? m : 'auto';
  });
  const [notice, setNotice] = useState('');
  const lines = parseLines(text);
  const pick = (title) => (assignTo === 'auto' ? autoAssign(title, team, tasks) : assignTo);

  const flash = (msg) => { setNotice(msg); setTimeout(() => setNotice(''), 3500); };

  const queueItems = (items, source) => {
    if (!items.length) return;
    actions.addTasks(items.map((i) => ({ ...i, source })));
    const who = [...new Set(items.map((i) => name(i.memberId)))].join(', ');
    flash(`Added ${items.length} task${items.length > 1 ? 's' : ''} for ${who}.`);
  };

  const submit = (e) => {
    e.preventDefault();
    queueItems(lines.map((l) => ({ title: cleanTitle(l), memberId: pick(l) })), 'you');
    setText('');
  };

  const saveAsDefaults = () => {
    const added = lines.map((l) => ({ id: newId('d'), title: cleanTitle(l), memberId: assignTo === 'auto' ? pick(l) : assignTo, daily: false }));
    actions.setDefaultActions([...defaultActions, ...added]);
    flash(`Saved ${added.length} default action${added.length > 1 ? 's' : ''}. Run ${added.length > 1 ? 'them' : 'it'} any time with one click.`);
  };

  const runDefault = (d) => queueItems([{ title: d.title, memberId: d.memberId === 'auto' ? autoAssign(d.title, team, tasks) : d.memberId }], 'default');
  const daily = defaultActions.filter((d) => d.daily);
  const updateDefault = (id, changes) => actions.setDefaultActions(defaultActions.map((d) => (d.id === id ? { ...d, ...changes } : d)));
  const removeDefault = (id) => actions.setDefaultActions(defaultActions.filter((d) => d.id !== id));

  const [newDefault, setNewDefault] = useState({ title: '', memberId: 'auto' });
  const addDefault = (e) => {
    e.preventDefault();
    if (!newDefault.title.trim()) return;
    actions.setDefaultActions([...defaultActions, { id: newId('d'), title: newDefault.title.trim(), memberId: newDefault.memberId, daily: false }]);
    setNewDefault({ title: '', memberId: newDefault.memberId });
  };

  const openCount = tasks.filter((t) => t.status !== 'done').length;
  const activeCount = pausedAll ? 0 : tasks.filter((t) => t.status === 'active' && team.find((m) => m.id === t.memberId)?.status === 'working').length;

  return (
    <>
      <PageHeader title="Task queue" sub={`What each AI employee is working on now and what's next. ${activeCount} in progress · ${openCount} open in total.`} />

      <div role="status" aria-live="polite" className={notice ? 'pill tone-accent' : 'sr-only'} style={notice ? { alignSelf: 'flex-start', fontSize: 13, padding: '8px 14px' } : undefined}>
        {notice && <Icon name="check" size={14} strokeWidth={3} />}{notice}
      </div>

      <div className="row">
        {/* ---- To-do prompt ---- */}
        <section aria-labelledby="todo-h" className="card card-pad stack" style={{ flex: '3 1 460px', minWidth: 0, '--gap': '14px' }}>
          <div className="stack" style={{ '--gap': '4px' }}>
            <h2 id="todo-h" className="h2">Give your team work</h2>
            <span className="small muted">Type a to-do list, one task per line. Use @name to pick someone, or let auto-assign choose by role.</span>
          </div>
          <form onSubmit={submit} className="stack" style={{ '--gap': '12px' }}>
            <label className="sr-only" htmlFor="todo-text">To-do list</label>
            <textarea id="todo-text" className="textarea" rows={5} value={text} onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && lines.length) submit(e); }}
              placeholder={'Call back everyone who left a voicemail today\nSend reminders on invoices over 30 days\n@Theo email the 5 leads from Tuesday’s webinar'} />

            {lines.length > 0 && (
              <div className="soft-box stack" style={{ '--gap': '6px' }}>
                <span className="label-caps">Will be added as</span>
                {lines.map((l, i) => (
                  <div key={i} className="inline between small" style={{ flexWrap: 'nowrap', gap: 12 }}>
                    <span style={{ minWidth: 0 }}>{i + 1}. {cleanTitle(l)}</span>
                    <span className="pill tone-accent" style={{ flex: '0 0 auto' }}>→ {name(pick(l))}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="inline" style={{ gap: 12 }}>
              <label className="inline small" style={{ gap: 8 }}>
                <span style={{ fontWeight: 600 }}>Assign to</span>
                <select className="select" style={{ width: 'auto' }} value={assignTo} onChange={(e) => setAssignTo(e.target.value)}>
                  <option value="auto">Auto-assign by role</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
                </select>
              </label>
              <span className="grow" />
              <button type="button" className="btn" disabled={!lines.length} onClick={saveAsDefaults} title="Keep these so you can run them with one click later">
                <Icon name="star" size={16} />Save as default
              </button>
              <button type="submit" className="btn btn-primary" disabled={!lines.length}>
                <Icon name="plus" size={16} strokeWidth={2.5} />Add {lines.length || ''} to queue
              </button>
            </div>
          </form>
        </section>

        {/* ---- Default actions ---- */}
        <section aria-labelledby="defaults-h" className="card" style={{ flex: '2 1 360px', minWidth: 0, overflow: 'hidden' }}>
          <div className="card-head">
            <div className="stack" style={{ '--gap': '2px' }}>
              <h2 id="defaults-h" className="h2">Default actions</h2>
              <span className="tiny muted">One click instead of typing. “Daily” ones run every morning by themselves.</span>
            </div>
            <button type="button" className="btn btn-sm btn-primary" disabled={!daily.length}
              onClick={() => queueItems(daily.map((d) => ({ title: d.title, memberId: d.memberId === 'auto' ? autoAssign(d.title, team, tasks) : d.memberId })), 'default')}>
              <Icon name="play" size={14} />Run daily set ({daily.length})
            </button>
          </div>
          {defaultActions.length === 0 && <div className="card-row small muted">No default actions yet. Add one below or save some from your to-do list.</div>}
          {defaultActions.map((d) => (
            <div key={d.id} className="card-row" style={{ padding: '10px 16px 10px 24px', gap: 10 }}>
              <div className="stack grow" style={{ '--gap': '4px', flex: '1 1 180px' }}>
                <span className="small" style={{ fontWeight: 600 }}>{d.title}</span>
                <select aria-label={`Who does “${d.title}”`} className="tiny" value={d.memberId} onChange={(e) => updateDefault(d.id, { memberId: e.target.value })}
                  style={{ border: 'none', background: 'transparent', color: 'var(--muted)', padding: 0, alignSelf: 'flex-start', cursor: 'pointer' }}>
                  <option value="auto">Auto-assign</option>
                  {team.map((m) => <option key={m.id} value={m.id}>{m.name} · {m.role}</option>)}
                </select>
              </div>
              <span className="inline tiny muted" style={{ gap: 0 }}>
                <Toggle checked={d.daily} onChange={(v) => updateDefault(d.id, { daily: v })} label={`Run “${d.title}” every morning`} />Daily
              </span>
              <button type="button" className="btn btn-sm" onClick={() => runDefault(d)}>Run</button>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Remove “${d.title}”`} onClick={() => removeDefault(d.id)}><Icon name="close" size={16} /></button>
            </div>
          ))}
          <form onSubmit={addDefault} className="card-row" style={{ background: 'var(--surface-2)', gap: 8 }}>
            <input className="input" style={{ flex: '2 1 180px', minHeight: 36 }} placeholder="New default action…" aria-label="New default action"
              value={newDefault.title} onChange={(e) => setNewDefault({ ...newDefault, title: e.target.value })} />
            <select className="select" style={{ flex: '1 1 110px', minHeight: 36 }} aria-label="Who does it" value={newDefault.memberId}
              onChange={(e) => setNewDefault({ ...newDefault, memberId: e.target.value })}>
              <option value="auto">Auto</option>
              {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <button type="submit" className="btn btn-sm btn-dashed" disabled={!newDefault.title.trim()}><Icon name="plus" size={14} />Add</button>
          </form>
        </section>
      </div>

      {/* ---- Queue per employee ---- */}
      <section aria-labelledby="board-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="board-h" className="h2">Who’s doing what</h2>
        <div className="grid-auto" style={{ '--min': '320px' }}>
          {team.map((m) => <MemberQueue key={m.id} member={m} />)}
        </div>
      </section>
    </>
  );
}

function MemberQueue({ member: m }) {
  const { state, actions } = useStore();
  const { team, tasks, pausedAll } = state;
  const mine = tasks.filter((t) => t.memberId === m.id);
  const active = mine.find((t) => t.status === 'active');
  const queued = mine.filter((t) => t.status === 'queued');
  const done = mine.filter((t) => t.status === 'done');
  const halted = pausedAll || m.status === 'paused';
  const [showDone, setShowDone] = useState(false);

  return (
    <article aria-label={`${m.name}'s tasks`} className="card" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <div className="card-head" style={{ padding: '14px 18px' }}>
        <Link to="member" param={m.id} className="inline" style={{ color: 'inherit', textDecoration: 'none', gap: 10, flexWrap: 'nowrap', minWidth: 0 }}>
          <Avatar person={m} size={36} />
          <span className="stack" style={{ '--gap': '0px', minWidth: 0 }}>
            <span className="h3">{m.name}</span>
            <span className="tiny muted">{m.role}</span>
          </span>
        </Link>
        <StatusPill status={m.status} pausedAll={pausedAll} />
      </div>

      <div className="stack" style={{ padding: '14px 18px', '--gap': '8px', borderBottom: '1px solid var(--border-soft)' }}>
        <span className="label-caps">Working on now</span>
        {active ? (
          <div className="stack" style={{ '--gap': '8px', padding: 12, borderRadius: 10, background: halted ? 'var(--bg)' : 'var(--accent-soft)', border: `1px solid ${halted ? 'var(--border)' : 'var(--border)'}` }}>
            <span style={{ fontWeight: 600, lineHeight: 1.4 }}>{active.title}</span>
            <Progress value={active.progress || 0} label={`${active.title} progress`} />
            <div className="inline between">
              <span className="tiny muted">
                {halted ? 'On hold while paused' : m.status === 'off' ? 'Starts when their hours begin' : `${active.progress || 0}% done`}
                {' · '}{SOURCE[active.source]?.label}
              </span>
              <button type="button" className="btn btn-sm" onClick={() => actions.completeTask(active.id)}><Icon name="check" size={14} strokeWidth={2.5} />Mark done</button>
            </div>
          </div>
        ) : (
          <span className="small muted">Nothing right now. Add a task above or run a default action.</span>
        )}
      </div>

      <div className="stack" style={{ padding: '14px 18px', '--gap': '6px', flex: 1 }}>
        <span className="label-caps">Up next {queued.length > 0 && `(${queued.length})`}</span>
        {queued.length === 0 && <span className="small muted">Queue is empty.</span>}
        <ol className="stack" style={{ listStyle: 'none', margin: 0, padding: 0, '--gap': '6px' }}>
          {queued.map((t, i) => (
            <li key={t.id} className="stack" style={{ '--gap': '6px', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border-soft)' }}>
              <div className="inline" style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 10 }}>
                <span className="tiny muted" style={{ fontWeight: 700, paddingTop: 2, flex: '0 0 auto' }}>{i + 1}</span>
                <span className="small grow" style={{ lineHeight: 1.4 }}>{t.title}</span>
              </div>
              <div className="inline" style={{ gap: 4, paddingLeft: 18 }}>
                <Pill tone={SOURCE[t.source]?.tone}>{SOURCE[t.source]?.label}</Pill>
                <span className="grow" />
                <IconBtn icon="up" label="Move up" disabled={i === 0} onClick={() => actions.moveTask(t.id, -1)} />
                <IconBtn icon="down" label="Move down" disabled={i === queued.length - 1} onClick={() => actions.moveTask(t.id, 1)} />
                <IconBtn icon="play" label="Start this now" onClick={() => actions.startTask(t.id)} />
                <select aria-label={`Give “${t.title}” to someone else`} className="tiny" value={m.id} onChange={(e) => actions.reassignTask(t.id, e.target.value)}
                  style={{ minHeight: 30, borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', padding: '0 4px', maxWidth: 92 }}>
                  {team.map((o) => <option key={o.id} value={o.id}>{o.id === m.id ? 'Reassign…' : o.name}</option>)}
                </select>
                <IconBtn icon="close" label="Remove task" onClick={() => actions.removeTask(t.id)} />
              </div>
            </li>
          ))}
        </ol>
      </div>

      {done.length > 0 && (
        <div style={{ borderTop: '1px solid var(--border-soft)', padding: '6px 18px 10px' }}>
          <button type="button" className="btn btn-sm btn-ghost" style={{ paddingLeft: 0, color: 'var(--muted)' }} aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
            <Icon name={showDone ? 'down' : 'next'} size={14} />Done today ({done.length})
          </button>
          {showDone && done.map((t) => (
            <div key={t.id} className="inline small muted" style={{ flexWrap: 'nowrap', gap: 8, padding: '3px 0' }}>
              <Icon name="check" size={14} color="var(--accent)" strokeWidth={2.5} /><span style={{ textDecoration: 'line-through' }}>{t.title}</span>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function IconBtn({ icon, label, onClick, disabled }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick}
      style={{ width: 30, height: 30, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: 6, border: '1px solid var(--border)', background: 'var(--surface)', cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.35 : 1, color: 'var(--ink-2)' }}>
      <Icon name={icon} size={14} />
    </button>
  );
}
