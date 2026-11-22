// "What you can text": every command the AI's number understands, with an example to copy.
// Comes from the same list the AI texts back when someone sends "help", so they always match.
import { useEffect, useState } from 'react';
import { getTextCommands } from '../api/client.js';

export default function TextCommands({ number, compact = false }) {
  const [data, setData] = useState(null);
  const [copied, setCopied] = useState('');
  useEffect(() => { getTextCommands().then(setData).catch(() => setData({ commands: [] })); }, []);
  const copy = (t) => { navigator.clipboard?.writeText(t).then(() => { setCopied(t); setTimeout(() => setCopied(''), 1500); }).catch(() => {}); };
  if (!data) return null;
  const groups = [...new Set(data.commands.map((c) => c.group))];
  return (
    <section className="card" style={{ overflow: 'hidden' }}>
      <div className="stack" style={{ '--gap': '4px', padding: '14px 20px' }}>
        <strong className="small">What you can text{number ? ` ${number}` : ' the AI'}</strong>
        <span className="tiny muted" style={{ lineHeight: 1.5 }}>Text these from your own phone. Words in quotes are posted exactly as you type them. Forgot one? Text <strong>help</strong> and it texts you this list. {data.siteCodes && `Site codes: ${data.siteCodes}.`}</span>
      </div>
      {groups.map((g) => (
        <div key={g}>
          <div className="tiny" style={{ padding: '6px 20px', background: 'var(--bg)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--muted)' }}>{g}</div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {data.commands.filter((c) => c.group === g).map((c) => (
              <li key={c.what} className="stack" style={{ '--gap': '4px', padding: compact ? '8px 20px' : '10px 20px', borderTop: '1px solid var(--border-soft)' }}>
                <span className="small" style={{ fontWeight: 600 }}>{c.what}</span>
                <span className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <code className="small" style={{ background: 'var(--bg)', padding: '3px 8px', borderRadius: 6 }}>{c.how}</code>
                  {c.example && c.example !== c.how && (
                    <button type="button" className="btn btn-xs btn-ghost" title="Copy this example" onClick={() => copy(c.example)} style={{ fontSize: 12 }}>
                      {copied === c.example ? 'Copied ✓' : <>e.g. <span style={{ fontFamily: 'var(--mono, monospace)' }}>{c.example}</span></>}
                    </button>
                  )}
                </span>
                {c.note && !compact && <span className="tiny muted">{c.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
