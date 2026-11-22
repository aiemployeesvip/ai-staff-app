// Shown when this copy isn't licensed (trial ended, or strict mode). Enter the key you were given.
import { useEffect, useState } from 'react';
import { getLicense, activateLicense } from '../api/client.js';

export default function Unlock({ onDone }) {
  const [st, setSt] = useState(null);
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { getLicense().then(setSt).catch(() => setSt({})); }, []);

  const activate = async () => {
    if (!key.trim()) return;
    setBusy(true); setErr('');
    try { await activateLicense(key.trim()); onDone?.(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--bg)' }}>
      <div className="card card-pad stack" style={{ '--gap': '16px', maxWidth: 460, width: '100%' }}>
        <div className="stack" style={{ '--gap': '4px' }}>
          <div aria-hidden="true" className="brand-mark" style={{ width: 34, height: 34, fontSize: 15 }}>AI</div>
          <h1 className="h2" style={{ fontSize: 20, marginTop: 8 }}>Your trial has ended</h1>
          <span className="small muted" style={{ lineHeight: 1.5 }}>
            {st?.reason || 'This free trial has ended.'} Contact whoever gave you this app to keep using it.
          </span>
        </div>
        {/* No keys are being handed out for now; this stays here for later. */}
        <details>
          <summary className="tiny muted" style={{ cursor: 'pointer' }}>Have a license key?</summary>
          <div className="stack" style={{ '--gap': '8px', marginTop: 8 }}>
            <textarea className="input" rows={3} value={key} onChange={(e) => setKey(e.target.value)} placeholder="Paste your license key here" style={{ resize: 'vertical', fontFamily: 'var(--mono, monospace)', fontSize: 13 }} />
            {err && <span className="small" style={{ color: 'var(--danger-ink)' }}>{err}</span>}
            <button type="button" className="btn btn-primary" disabled={busy || !key.trim()} onClick={activate}>{busy ? 'Checking…' : 'Unlock'}</button>
          </div>
        </details>
      </div>
    </div>
  );
}
