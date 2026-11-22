// Morgan, the AI Business Manager: one place to ask for anything.
//  • ManagerChat: talk to Morgan; each request is handed to the right employee and scheduled.
//  • AskManagerBox: the quick "Tell Morgan what you need" box on My team.
//  • CreateRole: describe a new AI employee and the sites they need; they join the team.
import { useEffect, useRef, useState } from 'react';
import { allRoles, nowLine, useStore } from '../store.jsx';
import { Link } from '../router.jsx';
import * as api from '../api/client.js';
import { isStatusQuestion, routeRequest } from '../data/routing.js';
import { Avatar, Icon } from './ui.jsx';

// Requests that might be a Google Calendar/Gmail action. We only call the parser on these (cheap
// pre-filter); the parser still returns null for anything that isn't actually a Google action.
const GOOGLE_HINT = /\b(book|schedule|appointment|appt|calendar|meeting|invite|remind(?:er)?|e-?mail|gmail)\b/i;
const FLIGHT_HINT = /\b(flights?|fly|flying|airfare|airline|plane tickets?)\b/i;
const MAP_HINT = /\b(maps?|directions|navigate|route to|near ?me|nearby|how far|drive to)\b/i;
// "post this to all my socials", "share X everywhere" -> fan out to every social at once.
const BROADCAST_HINT = /\b(post|share|publish)\b.*\b(all (my )?socials?|social ?media|everywhere|every (platform|site|network|social))\b/i;
const PLATFORM_NAME = { x: 'X', facebook: 'Facebook', linkedin: 'LinkedIn', instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube' };
function broadcastText(said) {
  const q = said.match(/["'“”]([^"'“”]{3,})["'“”]/);   // prefer quoted content
  if (q) return q[1].trim();
  return said.replace(/^.*?\b(post|share|publish)\b[:\s]*/i, '').replace(/\bto (all (my )?socials?|social ?media|everywhere|every (platform|site|network|social)).*$/i, '').trim();
}
const gWhen = (iso) => { try { return new Date(iso).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch { return iso; } };
const gResult = (a, r) => {
  if (a.service === 'gmail') return `Sent the email to ${a.args.to}.`;
  if (a.method === 'create') return `Booked "${a.args.title}" — it's on your Google Calendar.`;
  if (a.method === 'list') { const items = Array.isArray(r) ? r : []; return items.length ? `On your calendar: ${items.map((e) => e.title).slice(0, 5).join(', ')}.` : 'Nothing upcoming on your calendar.'; }
  return 'Done.';
};

// Talk to Morgan by voice: record the mic, send it through the backend voice loop
// (speech-to-text -> Morgan routes it -> a spoken reply), add the tasks, and play the reply.
export function MicButton() {
  const { state, actions } = useStore();
  const roles = allRoles(state);
  const others = state.team.filter((m) => m.roleId !== 'manager');
  const [stat, setStat] = useState('idle');   // idle | rec | work
  const recRef = useRef(null);
  const chunksRef = useRef([]);
  const team = () => others.map((m) => ({ id: m.id, name: m.name, role: m.role, duties: roles.find((r) => r.id === m.roleId)?.duties || [] }));

  const run = async () => {
    if (stat === 'rec') { try { recRef.current?.stop(); } catch { /* already stopped */ } return; }
    if (stat === 'work') return;
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch { actions.managerPost({ from: 'morgan', text: 'I couldn’t use the microphone. Allow mic access for this app and try again.' }); return; }
    chunksRef.current = [];
    const rec = new MediaRecorder(stream);
    recRef.current = rec;
    rec.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      setStat('work');
      try {
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const r = await api.voiceCommand(blob, team());
        if (r.heard) actions.managerPost({ from: 'you', text: r.heard });
        const ok = (r.assignments || []).filter((a) => others.some((m) => m.id === a.memberId));
        if (ok.length) actions.addTasks(ok.map((a) => ({ memberId: a.memberId, title: a.when ? `${a.title} · ${a.when}` : a.title, source: 'you' })));
        actions.managerPost({ from: 'morgan', text: r.reply, assignments: ok, unsure: r.unsure || [] });
        try { const wav = await api.voiceSpeak(r.reply); const url = URL.createObjectURL(wav); const audio = new Audio(url); audio.onended = () => URL.revokeObjectURL(url); audio.play().catch(() => {}); } catch { /* no audio is fine */ }
      } catch (e) { actions.managerPost({ from: 'morgan', text: e.message }); }
      finally { setStat('idle'); }
    };
    rec.start();
    setStat('rec');
  };

  return (
    <button type="button" className={`btn ${stat === 'rec' ? 'btn-primary' : ''}`} onClick={run} disabled={stat === 'work'}
      aria-label={stat === 'rec' ? 'Stop and send' : 'Talk to Morgan by voice'}
      title={stat === 'rec' ? 'Tap to stop and send' : 'Speak to Morgan'} style={{ flex: 'none' }}>
      <Icon name="mic" size={16} />{stat === 'rec' ? 'Stop' : stat === 'work' ? '…' : 'Speak'}
    </button>
  );
}

// ---------------------------------------------------------------- sending a request to Morgan
export function useManager() {
  const { state, actions } = useStore();
  const roles = allRoles(state);
  const others = state.team.filter((m) => m.roleId !== 'manager');

  return async function send(text) {
    const said = String(text || '').trim();
    if (!said) return;
    actions.managerPost({ from: 'you', text: said });

    if (isStatusQuestion(said)) {
      const lines = others.map((m) => ({ memberId: m.id, title: nowLine(m, state.tasks, state.pausedAll) }));
      actions.managerPost({ from: 'morgan', text: 'Here’s where everyone is right now:', status: lines });
      return;
    }

    // Google actions (Calendar/Gmail) run through Google's official APIs. Parse the request; if it is
    // one, Morgan shows it for confirmation before anything is sent or booked (nothing happens yet).
    if (!api.usingMockData && typeof window !== 'undefined' && window.desktop?.google && GOOGLE_HINT.test(said)) {
      try {
        const { action } = await api.planGoogleAction(said);
        if (action) { actions.managerPost({ from: 'morgan', text: 'I can do this through Google — just confirm:', googleAction: action }); return; }
      } catch { /* fall through to normal routing */ }
    }

    // Broadcast: one post -> every social at once, posted in your real browser by the vision agent.
    // Each platform becomes an approval-pending task; nothing goes out until you approve it.
    if (!api.usingMockData && BROADCAST_HINT.test(said)) {
      const text = broadcastText(said);
      if (text) {
        try {
          const r = await api.broadcast({ text });
          const names = r.queued.map((q) => PLATFORM_NAME[q.platform] || q.platform);
          const skip = (r.skipped || []).map((s) => s.why).join(' ');
          actions.managerPost({
            from: 'morgan',
            text: r.queued.length
              ? `Ready to post to ${names.join(', ')} — approve ${r.queued.length === 1 ? 'it' : 'them'} and it goes out.${skip ? ' ' + skip : ''}`
              : `I couldn't line those up. ${skip || 'Try adding a photo or video for image/video networks.'}`,
            broadcastReady: r.queued.length > 0,
          });
        } catch (e) { actions.managerPost({ from: 'morgan', text: `Couldn't start the broadcast: ${e.message}` }); }
        return;
      }
    }

    // Flights/Maps: no sign-in needed to search, and Flights has no API, so Morgan deep-links the real
    // site to the search (reliable) and points you to the tab to see results.
    if (typeof window !== 'undefined' && window.desktop?.searchSite) {
      const site = FLIGHT_HINT.test(said) ? 'googleflights' : MAP_HINT.test(said) ? 'googlemaps' : null;
      if (site) {
        try {
          await window.desktop.searchSite(site, said);
          const kai = state.team.find((m) => m.roleId === 'travel') || others[0];
          actions.managerPost({ from: 'morgan', text: site === 'googleflights' ? 'I pulled up flights for that — open the tab to see the options:' : 'I pulled that up on the map:', travelOpen: kai ? { memberId: kai.id } : null });
          return;
        } catch { /* fall through to normal routing */ }
      }
    }

    // Live: Bonsai decides (it understands more than keywords). Sample mode or if it fails: keyword routing.
    let routed = null;
    if (!api.usingMockData) {
      try {
        const team = others.map((m) => ({ id: m.id, name: m.name, role: m.role, duties: roles.find((r) => r.id === m.roleId)?.duties || [] }));
        const r = await api.routeWithManager(said, team);
        const ok = (r.assignments || []).filter((a) => others.some((m) => m.id === a.memberId) && a.title);
        if (ok.length || (r.unsure || []).length) routed = { assignments: ok, unsure: r.unsure || [] };
      } catch { /* fall back below */ }
    }
    routed ||= routeRequest(said, others, roles);

    if (routed.assignments.length) {
      actions.addTasks(routed.assignments.map((a) => ({ memberId: a.memberId, title: a.when ? `${a.title} · ${a.when}` : a.title, source: 'you' })));
    }
    const n = routed.assignments.length;
    actions.managerPost({
      from: 'morgan',
      text: n ? `On it. I handed out ${n} thing${n > 1 ? 's' : ''} and put ${n > 1 ? 'them' : 'it'} in the task queue:` : 'I wasn’t sure who should handle that.',
      assignments: routed.assignments,
      unsure: routed.unsure,
    });
  };
}

// The confirm card for a parsed Google action. Nothing runs until the owner clicks the verb button;
// then it goes through the official Google API (window.desktop.google.call) and Morgan reports back.
function GoogleActionCard({ entry, index }) {
  const { actions } = useStore();
  const [busy, setBusy] = useState(false);
  const a = entry.googleAction;
  const desktop = typeof window !== 'undefined' ? window.desktop : null;
  const detail = a.service === 'gmail'
    ? [`To: ${a.args.to}`, `Subject: ${a.args.subject}`, a.args.body ? `"${a.args.body}"` : null].filter(Boolean)
    : a.method === 'create'
      ? [a.args.title, `${gWhen(a.args.start)} – ${gWhen(a.args.end)}`, a.args.location].filter(Boolean)
      : ['Check your upcoming events'];
  const verb = a.service === 'gmail' ? 'Send email' : a.method === 'create' ? 'Book it' : 'Check calendar';
  const run = async () => {
    setBusy(true);
    try {
      const st = await desktop?.google?.status();
      if (!st?.connected) { actions.managerUpdate(index, { googleDone: true }); actions.managerPost({ from: 'morgan', text: 'Connect Google first: Setup -> Sign-ins -> Connect Google.' }); return; }
      const r = await desktop.google.call(a.service, a.method, a.args);
      actions.managerUpdate(index, { googleDone: true });
      actions.managerPost({ from: 'morgan', text: gResult(a, r) });
    } catch (e) {
      actions.managerUpdate(index, { googleDone: true });
      actions.managerPost({ from: 'morgan', text: `That didn't go through: ${e.message}` });
    } finally { setBusy(false); }
  };
  const cancel = () => actions.managerUpdate(index, { googleDone: true, googleCancelled: true });
  return (
    <div className="stack" style={{ '--gap': '8px', padding: 10, borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border-soft)' }}>
      <div className="stack" style={{ '--gap': '2px' }}>
        {detail.map((d, i) => <span key={i} className="tiny" style={{ color: 'var(--ink)' }}>{d}</span>)}
      </div>
      <div className="inline" style={{ gap: 8 }}>
        <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={run}>{busy ? 'Working…' : verb}</button>
        <button type="button" className="btn btn-sm" disabled={busy} onClick={cancel}>Cancel</button>
      </div>
    </div>
  );
}

function Bubble({ entry, index }) {
  const { state, actions } = useStore();
  const who = (id) => state.team.find((m) => m.id === id);
  const morgan = state.team.find((m) => m.roleId === 'manager');
  const mine = entry.from === 'you';
  const assign = (part, memberId) => {
    actions.addTasks([{ memberId, title: part, source: 'you' }]);
    actions.managerUpdate(index, {
      unsure: entry.unsure.filter((u) => u !== part),
      assignments: [...(entry.assignments || []), { memberId, title: part, when: null }],
    });
  };
  return (
    <div className="inline" style={{ gap: 10, alignItems: 'flex-start', flexWrap: 'nowrap', flexDirection: mine ? 'row-reverse' : 'row' }}>
      {!mine && morgan && <Avatar person={morgan} size={32} />}
      <div className="stack" style={{ '--gap': '8px', maxWidth: 620, padding: '10px 14px', borderRadius: 14, background: mine ? 'var(--accent)' : 'var(--surface-2)', color: mine ? '#fff' : undefined, border: mine ? 'none' : '1px solid var(--border-soft)' }}>
        <span className="small" style={{ lineHeight: 1.5, whiteSpace: 'pre-line' }}>{entry.text}</span>
        {(entry.assignments || []).map((a, i) => {
          const m = who(a.memberId);
          return (
            <Link key={i} to="member" param={a.memberId} className="inline small" style={{ gap: 8, flexWrap: 'nowrap', padding: '6px 8px', borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border-soft)', color: 'var(--ink)', textDecoration: 'none' }}>
              {m && <Avatar person={m} size={22} />}
              <strong style={{ flex: '0 0 auto' }}>{m?.name}</strong>
              <span className="grow" style={{ minWidth: 0 }}>{a.title}</span>
              {a.when && <span className="pill tone-blue" style={{ flex: '0 0 auto' }}>{a.when}</span>}
            </Link>
          );
        })}
        {(entry.status || []).map((s) => {
          const m = who(s.memberId);
          return m && (
            <Link key={s.memberId} to="member" param={m.id} className="inline small" style={{ gap: 8, flexWrap: 'nowrap', color: 'var(--ink)', textDecoration: 'none' }}>
              <Avatar person={m} size={22} /><strong style={{ flex: '0 0 auto' }}>{m.name}</strong><span className="ink2">{s.title}</span>
            </Link>
          );
        })}
        {entry.googleAction && !entry.googleDone && <GoogleActionCard entry={entry} index={index} />}
        {entry.googleCancelled && <span className="tiny muted">Cancelled.</span>}
        {entry.travelOpen && <Link to="member" param={entry.travelOpen.memberId} query={{ tab: 'Site tabs' }} className="btn btn-sm btn-primary" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}>Open the tab →</Link>}
        {entry.broadcastReady && <Link to="agent" className="btn btn-sm btn-primary" style={{ alignSelf: 'flex-start', textDecoration: 'none' }}>Review &amp; approve posts →</Link>}
        {(entry.unsure || []).map((part) => (
          <div key={part} className="stack" style={{ '--gap': '6px', padding: 8, borderRadius: 8, background: 'var(--warn-soft)' }}>
            <span className="small" style={{ color: 'var(--warn-ink)' }}>Who should do <strong>“{part}”</strong>?</span>
            <div className="inline" style={{ gap: 4 }}>
              {state.team.filter((m) => m.roleId !== 'manager').map((m) => <button key={m.id} type="button" className="chip chip-sm" onClick={() => assign(part, m.id)}>{m.name}</button>)}
            </div>
          </div>
        ))}
        <span className="tiny" style={{ opacity: 0.7 }}>{entry.at}</span>
      </div>
    </div>
  );
}

export function ManagerChat() {
  const { state } = useStore();
  const send = useManager();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [state.managerChat.length]);
  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() || busy) return;
    const t = text; setText(''); setBusy(true);
    try { await send(t); } finally { setBusy(false); }
  };
  return (
    <section aria-label="Talk to Morgan" className="card" style={{ overflow: 'hidden' }}>
      <div className="stack" style={{ padding: 20, '--gap': '14px', maxHeight: 560, overflowY: 'auto' }}>
        {state.managerChat.map((m, i) => <Bubble key={i} entry={m} index={i} />)}
        {busy && <span className="small muted">Morgan is figuring out who should do that…</span>}
        <div ref={end} />
      </div>
      <form onSubmit={submit} className="inline" style={{ gap: 8, padding: 14, borderTop: '1px solid var(--border-soft)', flexWrap: 'nowrap' }}>
        <label className="sr-only" htmlFor="mgr-text">Message Morgan</label>
        <input id="mgr-text" className="input" placeholder="Tell Morgan what you need, e.g. “post the fall special Thursday and send invoice reminders tomorrow”" value={text} onChange={(e) => setText(e.target.value)} />
        {!api.usingMockData && <MicButton />}
        <button type="submit" className="btn btn-primary" disabled={!text.trim() || busy}>Send</button>
      </form>
    </section>
  );
}

export function AskManagerBox() {
  const { state } = useStore();
  const send = useManager();
  const morgan = state.team.find((m) => m.roleId === 'manager');
  const [text, setText] = useState('');
  const [sent, setSent] = useState(false);
  if (!morgan) return null;
  const last = [...state.managerChat].reverse().find((m) => m.from === 'morgan');
  const submit = async (e) => { e.preventDefault(); const t = text; setText(''); await send(t); setSent(true); };
  return (
    <section aria-label={`Ask ${morgan.name}`} className="card card-pad stack" style={{ '--gap': '10px' }}>
      <form onSubmit={submit} className="inline" style={{ gap: 10, flexWrap: 'nowrap' }}>
        <Avatar person={morgan} size={36} />
        <label className="sr-only" htmlFor="ask-mgr">Tell {morgan.name} what you need</label>
        <input id="ask-mgr" className="input" placeholder={`Tell ${morgan.name} what you need, and it goes to the right person`} value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Send</button>
      </form>
      {sent && last && (
        <div className="stack small" style={{ '--gap': '4px', paddingLeft: 46 }}>
          <span className="ink2">{last.text} {(last.assignments || []).map((a) => `${state.team.find((m) => m.id === a.memberId)?.name}: ${a.title}${a.when ? ` (${a.when})` : ''}`).join(' · ')}</span>
          <Link to="member" param={morgan.id} query={{ tab: `Talk to ${morgan.name}` }} className="tiny" style={{ fontWeight: 600 }}>Open the conversation →</Link>
        </div>
      )}
    </section>
  );
}
