// Step-by-step guide + fields for connecting with the business's own developer keys.
import { useState } from 'react';

export default function KeysForm({ guide, platformName, before, submitLabel = 'Test & connect', onSubmit, onBack, busy, error }) {
  const [values, setValues] = useState({});
  const [shown, setShown] = useState({});
  const missing = guide.fields.filter((f) => !String(values[f.id] || '').trim());

  const submit = (e) => {
    e.preventDefault();
    if (missing.length) return;
    onSubmit(Object.fromEntries(guide.fields.map((f) => [f.id, String(values[f.id]).trim()])));
  };

  return (
    <form noValidate onSubmit={submit} className="stack" style={{ '--gap': '16px' }}>
      <div className="soft-box stack" style={{ '--gap': '8px', padding: 16 }}>
        <div className="inline between">
          <span className="label-caps">How to get your keys</span>
          {guide.time && <span className="tiny muted">{guide.time}</span>}
        </div>
        <ol className="stack small ink2" style={{ margin: 0, paddingLeft: 20, '--gap': '6px', lineHeight: 1.5 }}>
          {guide.steps.map((s, i) => <li key={i}>{s}</li>)}
        </ol>
        {guide.site && (
          <a href={guide.site} target="_blank" rel="noopener noreferrer" className="small" style={{ fontWeight: 600, alignSelf: 'flex-start' }}>
            Open the {platformName} developer site ↗
          </a>
        )}
      </div>

      {guide.caveat && <div className="small" style={{ background: 'var(--warn-soft)', color: 'var(--warn-ink)', borderRadius: 10, padding: '10px 12px', lineHeight: 1.5 }}>{guide.caveat}</div>}

      {before}

      {guide.fields.map((f) => (
        <div key={f.id} className="field">
          <label htmlFor={`k-${f.id}`}>{f.label}</label>
          <div style={{ position: 'relative' }}>
            <input id={`k-${f.id}`} className="input" autoComplete="off" spellCheck={false} placeholder={f.placeholder}
              type={f.secret && !shown[f.id] ? 'password' : 'text'} style={f.secret ? { paddingRight: 64 } : undefined}
              value={values[f.id] || ''} onChange={(e) => setValues({ ...values, [f.id]: e.target.value })} />
            {f.secret && (
              <button type="button" className="linkish small" style={{ position: 'absolute', right: 12, top: 0, height: '100%' }}
                aria-label={`${shown[f.id] ? 'Hide' : 'Show'} ${f.label}`} onClick={() => setShown({ ...shown, [f.id]: !shown[f.id] })}>
                {shown[f.id] ? 'Hide' : 'Show'}
              </button>
            )}
          </div>
          {f.help && <span className="tiny muted">{f.help}</span>}
        </div>
      ))}

      <p className="tiny muted" style={{ lineHeight: 1.5 }}>Your keys go straight to our server, which tests them and stores them encrypted. They’re never saved in your browser, and you can remove them any time by disconnecting.</p>
      {error && <div role="alert" className="small" style={{ color: 'var(--danger-ink)', background: 'var(--danger-soft)', border: '1px solid #F2C9C4', borderRadius: 10, padding: '10px 12px' }}>{error}</div>}

      <div className="inline" style={{ justifyContent: 'flex-end', gap: 10 }}>
        {onBack && <button type="button" className="btn" onClick={onBack}>Back</button>}
        <button type="submit" className="btn btn-primary" disabled={busy || missing.length > 0}>{busy ? 'Testing your keys…' : submitLabel}</button>
      </div>
    </form>
  );
}
