// Phone setup: everything a new user needs so the AI can text them -- set up on their own, step by step.
// Texts go out through a free TextNow number (signed in inside the AI's browser). Each step shows its
// live status and a button to fix it. (A paid provider like Twilio can be added later as another choice.)
import { useEffect, useState } from 'react';
import { PageHeader } from '../components/ui.jsx';
import LockedNumbers from '../components/LockedNumbers.jsx';
import TextCommands from '../components/TextCommands.jsx';
import { getTextnowStatus, openTextnow, startTextWatcher, sendTestText, saveMessageSettings } from '../api/client.js';

function Step({ n, done, warn, title, children }) {
  const color = done ? 'var(--accent)' : warn ? 'var(--warn-ink, #b45309)' : 'var(--muted)';
  return (
    <li className="inline" style={{ gap: 12, padding: '12px 20px', borderTop: '1px solid var(--border-soft)', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
      <span style={{ flex: 'none', width: 24, height: 24, borderRadius: 999, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700, color: '#fff', background: color }}>{done ? '✓' : n}</span>
      <div className="stack" style={{ '--gap': '6px', minWidth: 0, flex: 1 }}>
        <strong className="small">{title}</strong>
        {children}
      </div>
    </li>
  );
}

export default function PhoneSetup() {
  const [st, setSt] = useState(null);
  const [num, setNum] = useState('');
  const [phone, setPhone] = useState('');
  const [msg, setMsg] = useState({});   // per-step messages
  const [busy, setBusy] = useState('');

  const load = () => getTextnowStatus().then((s) => {
    setSt(s);
    setNum((v) => v || s.textnowNumber || '');
    setPhone((v) => v || s.forwardPhone || '');
  }).catch((e) => setSt({ error: e.message }));
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);

  const act = async (key, fn, ok) => {
    setBusy(key); setMsg((m) => ({ ...m, [key]: '' }));
    try { const r = await fn(); setMsg((m) => ({ ...m, [key]: typeof ok === 'function' ? ok(r) : ok })); load(); }
    catch (e) { setMsg((m) => ({ ...m, [key]: e.message })); }
    setBusy('');
  };

  if (!st) return <div className="empty small muted">Checking your texting setup…</div>;
  if (st.error) return <div className="small" style={{ color: 'var(--danger-ink)' }}>{st.error}</div>;

  const allGood = st.textnowOpen && st.signedIn && st.textnowNumber && st.watcherOnline && st.forwardPhone && !st.captcha;

  return (
    <>
      <PageHeader title="Phone setup" sub="Set up the number the AI texts you from. It's free with TextNow -- follow the steps below." />

      <section className="card card-pad stack" style={{ '--gap': '10px' }}>
        <strong className="small">How texts are sent</strong>
        <label className="inline" style={{ gap: 10, cursor: 'pointer' }}>
          <input type="radio" name="provider" checked readOnly style={{ accentColor: 'var(--accent)' }} />
          <span className="small"><strong>TextNow</strong> (free) -- a free phone number, used inside the AI's browser.</span>
        </label>
        <label className="inline" style={{ gap: 10, opacity: 0.55 }}>
          <input type="radio" name="provider" disabled />
          <span className="small"><strong>Twilio</strong> (paid, about $1/month + ~1¢ a text) -- no CAPTCHAs, most reliable. <em>Coming soon.</em></span>
        </label>
        <span className="tiny muted" style={{ lineHeight: 1.5 }}>Good to know about free TextNow: it sometimes asks you to prove you're human (press-and-hold) -- the app pauses and pops up an alert so you can do it. TextNow can also take back a number that isn't used for a while; the AI texting you keeps it active.</span>
      </section>

      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="inline between" style={{ padding: '12px 20px', gap: 10 }}>
          <strong className="small">Set up TextNow</strong>
          {allGood ? <span className="pill" style={{ background: 'var(--accent-soft)', color: 'var(--accent-ink)' }}>All set ✓</span> : <span className="tiny muted">Updates on its own as you go</span>}
        </div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          <Step n={1} done={st.textnowOpen} title="Open TextNow in the AI's browser">
            <span className="tiny muted">{!st.browserOpen ? "The AI's browser isn't running yet -- start the app's browser, then come back." : st.textnowOpen ? 'TextNow is open.' : 'This opens TextNow in the browser the AI uses.'}</span>
            <div><button type="button" className="btn btn-sm btn-primary" disabled={busy === 'open' || !st.browserOpen} onClick={() => act('open', openTextnow, 'Opened -- look for the TextNow window.')}>{st.textnowOpen ? 'Show TextNow' : 'Open TextNow'}</button></div>
            {msg.open && <span className="tiny muted">{msg.open}</span>}
          </Step>

          <Step n={2} done={st.signedIn} title="Sign in to TextNow (or sign up free)">
            <span className="tiny muted" style={{ lineHeight: 1.5 }}>In the TextNow window, sign in. No account? Choose <strong>Sign up</strong> -- it's free, and TextNow lets you pick a number in your area code. This turns green once you're in.</span>
          </Step>

          <Step n={3} done={!!st.textnowNumber} title="Your TextNow number">
            <span className="tiny muted">The number TextNow gave you (shown at the top-left in TextNow). People see texts from this number.</span>
            <div className="inline" style={{ gap: 8 }}>
              <input className="input" type="tel" value={num} onChange={(e) => setNum(e.target.value)} placeholder="(555) 123-4567" style={{ maxWidth: 200, minHeight: 36 }} />
              <button type="button" className="btn btn-sm" disabled={!num.trim() || busy === 'num'} onClick={() => act('num', () => saveMessageSettings({ textnowNumber: num }), 'Saved.')}>Save</button>
            </div>
            {msg.num && <span className="tiny muted">{msg.num}</span>}
          </Step>

          <Step n={4} done={st.watcherOnline} warn={!st.watcherOnline && st.signedIn} title="Text helper running">
            <span className="tiny muted">The helper reads your texts and sends the AI's replies through TextNow.{!st.watcherInstalled && ' It isn\'t installed on this computer yet.'}</span>
            {!st.watcherOnline && <div><button type="button" className="btn btn-sm btn-primary" disabled={busy === 'watch' || !st.watcherInstalled} onClick={() => act('watch', startTextWatcher, 'Starting… this turns green in a few seconds.')}>Start it</button></div>}
            {msg.watch && <span className="tiny muted">{msg.watch}</span>}
          </Step>

          <Step n={5} done={!!st.forwardPhone} title="Your own phone number">
            <span className="tiny muted">Where the AI texts you (new messages, "done" updates). Only numbers on your locked list can text it commands.</span>
            <div className="inline" style={{ gap: 8 }}>
              <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Your cell number" style={{ maxWidth: 200, minHeight: 36 }} />
              <button type="button" className="btn btn-sm" disabled={!phone.trim() || busy === 'phone'} onClick={() => act('phone', () => saveMessageSettings({ forwardPhone: phone }), 'Saved.')}>Save</button>
            </div>
            {msg.phone && <span className="tiny muted">{msg.phone}</span>}
          </Step>

          <Step n={6} done={false} warn={st.captcha} title="Send a test text">
            {st.captcha
              ? <span className="tiny" style={{ color: 'var(--warn-ink)' }}>TextNow wants you to prove you're human. Open TextNow (step 1) and do the press-and-hold check{st.held ? ` -- ${st.held} text${st.held === 1 ? ' is' : 's are'} waiting` : ''}.</span>
              : <span className="tiny muted">Sends a text from your TextNow number to your phone. If it arrives, you're done -- see "What you can text" below for everything it can do.</span>}
            <div><button type="button" className="btn btn-sm btn-primary" disabled={busy === 'test' || !st.forwardPhone || !st.watcherOnline || !st.signedIn} onClick={() => act('test', sendTestText, (r) => `Sent to ${r.to} -- check your phone.`)}>Send test text</button></div>
            {msg.test && <span className="tiny muted">{msg.test}</span>}
          </Step>
        </ol>
      </section>

      <TextCommands number={st.textnowNumber} />

      <LockedNumbers />
    </>
  );
}
