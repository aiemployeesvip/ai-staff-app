import { useEffect, useState } from 'react';
import { useStore } from '../store.jsx';
import * as api from '../api/client.js';
import { Icon } from '../components/ui.jsx';

const PROVIDERS = [['google', 'Google'], ['microsoft', 'Microsoft'], ['apple', 'Apple']];
const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export default function Login({ route }) {
  const { actions } = useStore();
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup' | 'forgot'
  const [form, setForm] = useState({ name: '', business: '', email: '', password: '' });
  const [remember, setRemember] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Coming back from Google / Microsoft / Apple sign-in:  #/login?token=...
  useEffect(() => {
    const token = route?.query.get('token');
    if (!token) return;
    api.setToken(token);
    api.getMe()
      .then((user) => { actions.signIn({ user, token }); window.location.hash = '#/member/zoe'; })
      .catch(() => setError('That sign-in didn’t work. Please try again.'));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const switchTo = (m) => { setMode(m); setError(''); setSent(false); };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isEmail(form.email)) return setError('Enter a valid email address.');
    if (mode === 'forgot') {
      setBusy(true);
      try { await api.forgotPassword(form.email.trim()); setSent(true); } catch (e) { setError(e.status === 501 ? 'Password reset by email isn’t set up yet.' : 'Couldn’t send the email. Try again in a minute.'); }
      return setBusy(false);
    }
    if (mode === 'signup') {
      if (!form.name.trim()) return setError('Enter your name.');
      if (!form.business.trim()) return setError('Enter your business name.');
      if (form.password.length < 8) return setError('Use at least 8 characters for your password.');
    } else if (!form.password) return setError('Enter your password.');

    setBusy(true);
    try {
      const body = { ...form, email: form.email.trim(), name: form.name.trim(), business: form.business.trim() };
      const session = mode === 'signup' ? await api.signup(body) : await api.login(body);
      actions.signIn(session, remember);
      window.location.hash = '#/member/zoe';
    } catch (e) {
      // Show the server's own reason (wrong password, account exists, too many tries…) when there is one
      setError(e.status && e.status < 500 && e.message ? e.message
        : e.status ? 'The server had a problem. Try again in a minute.'
        : mode === 'signup' ? 'Couldn’t create your account. That email may already be in use.' : 'That email and password don’t match.');
    }
    setBusy(false);
  };

  const oauth = (provider) => {
    const url = api.oauthSignInUrl(provider);
    if (url) { window.location.href = url; return; }
    actions.signIn({ user: { name: 'Sample Owner', email: `owner@${provider}.example`, business: '[Business name]', role: 'Owner' }, token: 'sample-token' }, remember);
  };

  const titles = {
    signin: ['Welcome back', 'Sign in to manage your AI team.'],
    signup: ['Create your account', 'Set up your business and hire your first AI employee in minutes.'],
    forgot: ['Reset your password', 'Enter your email and we’ll send you a link to choose a new one.'],
  };

  return (
    <div className="login">
      <aside className="login-side" aria-hidden="true">
        <div className="brand" style={{ padding: 0 }}><div className="brand-mark" style={{ background: '#fff', color: 'var(--accent)' }}>AI</div><span className="brand-name">AI Employees</span></div>
        <div className="stack" style={{ '--gap': '14px', maxWidth: 420 }}>
          <p style={{ font: '600 34px/1.15 var(--display)', letterSpacing: '-.5px' }}>An AI team that answers, books, follows up and posts for your business.</p>
          <p style={{ color: 'var(--border)', fontSize: 15, lineHeight: 1.55 }}>You stay in charge: approve what goes out, pause anyone at any time, and see every task they’re working on.</p>
        </div>
        <span className="small" style={{ color: 'var(--border)' }}>© AI Employees</span>
      </aside>

      <main className="login-main">
        <div className="stack" style={{ width: '100%', maxWidth: 400, '--gap': '22px' }}>
          <div className="brand login-brand-mobile" style={{ padding: 0 }}><div aria-hidden="true" className="brand-mark">AI</div><span className="brand-name">AI Employees</span></div>
          <div className="stack" style={{ '--gap': '6px' }}>
            <h1 style={{ font: '600 30px var(--display)' }}>{titles[mode][0]}</h1>
            <p className="muted" style={{ fontSize: 15, lineHeight: 1.5 }}>{titles[mode][1]}</p>
          </div>

          {mode !== 'forgot' && api.usingMockData && (
            <>
              <div className="stack" style={{ '--gap': '10px' }}>
                {PROVIDERS.map(([id, label]) => (
                  <button key={id} type="button" className="btn" onClick={() => oauth(id)}>Continue with {label}</button>
                ))}
              </div>
              <div className="inline tiny muted" style={{ flexWrap: 'nowrap', gap: 12 }}>
                <span style={{ flex: 1, height: 1, background: 'var(--border)' }} />or use your email<span style={{ flex: 1, height: 1, background: 'var(--border)' }} />
              </div>
            </>
          )}

          {sent ? (
            <div className="soft-box stack" style={{ '--gap': '6px', padding: 16 }}>
              <span style={{ fontWeight: 600 }}>Check your email</span>
              <span className="small ink2">If an account exists for {form.email.trim()}, a reset link is on its way.</span>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="stack" style={{ '--gap': '14px' }}>
              {mode === 'signup' && (
                <>
                  <div className="field"><label htmlFor="li-name">Your name</label><input id="li-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} /></div>
                  <div className="field"><label htmlFor="li-biz">Business name</label><input id="li-biz" className="input" autoComplete="organization" value={form.business} onChange={set('business')} /></div>
                </>
              )}
              <div className="field"><label htmlFor="li-email">Email</label><input id="li-email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} /></div>
              {mode !== 'forgot' && (
                <div className="field">
                  <div className="inline between">
                    <label htmlFor="li-pw" className="field-label">Password</label>
                    {mode === 'signin' && <button type="button" className="linkish small" onClick={() => switchTo('forgot')}>Forgot password?</button>}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input id="li-pw" type={showPw ? 'text' : 'password'} className="input" style={{ paddingRight: 70 }}
                      autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={form.password} onChange={set('password')} />
                    <button type="button" className="linkish small" style={{ position: 'absolute', right: 12, top: 0, height: '100%' }}
                      aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(!showPw)}>{showPw ? 'Hide' : 'Show'}</button>
                  </div>
                  {mode === 'signup' && <span className="tiny muted">At least 8 characters.</span>}
                </div>
              )}
              {mode !== 'forgot' && (
                <label className="inline small ink2" style={{ gap: 10, minHeight: 32 }}>
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} style={{ width: 18, height: 18, accentColor: 'var(--accent)' }} />
                  Keep me signed in on this device
                </label>
              )}
              {error && <div role="alert" className="small" style={{ color: 'var(--danger-ink)', background: 'var(--danger-soft)', border: '1px solid #F2C9C4', borderRadius: 10, padding: '10px 12px' }}>{error}</div>}
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'One moment…' : mode === 'signup' ? 'Create account' : mode === 'forgot' ? 'Send reset link' : 'Sign in'}
                {!busy && <Icon name="arrow" size={16} />}
              </button>
            </form>
          )}

          <p className="small muted" style={{ textAlign: 'center' }}>
            {mode === 'signin' && <>New here? <button type="button" className="linkish" onClick={() => switchTo('signup')}>Create an account</button></>}
            {mode === 'signup' && <>Already have an account? <button type="button" className="linkish" onClick={() => switchTo('signin')}>Sign in</button></>}
            {mode === 'forgot' && <button type="button" className="linkish" onClick={() => switchTo('signin')}>Back to sign in</button>}
          </p>

          {api.usingMockData && (
            <p className="tiny muted" style={{ textAlign: 'center', lineHeight: 1.5 }}>
              Sample mode: no backend is connected, so any email and password will sign you in.
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
