// "Locked numbers": the only phones allowed to text commands to the AI's texting number (post to
// socials with Morgan "...", answer Instagram DMs with "reply ..."). Anyone else who texts it gets
// no answer. Shown on Phone setup and on the Messages tab -- both edit the same saved list.
import { useEffect, useState } from 'react';
import { Icon } from './ui.jsx';
import { getMessageSettings, saveMessageSettings } from '../api/client.js';

const digits = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const pretty = (n) => (n.length === 10 ? `(${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6)}` : n);

export default function LockedNumbers() {
  const [list, setList] = useState(null);   // null = loading
  const [fallback, setFallback] = useState('');   // the forward number, used while the list is empty
  const [draft, setDraft] = useState('');
  const [err, setErr] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getMessageSettings()
      .then((s) => { setList(s.commandPhones || []); setFallback(digits(s.forwardPhone)); })
      .catch(() => { setList([]); setErr("Couldn't load your locked numbers."); });
  }, []);

  const save = async (next) => {
    setList(next); setSaved(false); setErr('');
    try { const s = await saveMessageSettings({ commandPhones: next }); setList(s.commandPhones || next); setSaved(true); setTimeout(() => setSaved(false), 1500); }
    catch { setErr("Couldn't save -- try again."); }
  };
  const add = () => {
    const n = digits(draft);
    if (n.length !== 10) { setErr('Enter a full 10-digit phone number.'); return; }
    if (list.includes(n)) { setDraft(''); return; }
    setDraft('');
    save([...list, n]);
  };

  return (
    <section className="card card-pad stack" style={{ '--gap': '10px' }}>
      <div className="inline between">
        <strong className="small inline" style={{ gap: 6 }}><Icon name="lock" size={15} />Locked numbers</strong>
        {saved && <span className="tiny" style={{ color: 'var(--accent-ink)' }}>Saved ✓</span>}
      </div>
      <span className="tiny muted" style={{ lineHeight: 1.5 }}>
        Only these phones can text commands to your AI's number — posting to your socials and replying to messages.
        Anyone else who texts it gets no answer.
      </span>

      {list === null ? <span className="tiny muted">Loading…</span> : (
        <>
          <div className="inline" style={{ gap: 8, flexWrap: 'wrap' }}>
            {list.map((n) => (
              <span key={n} className="inline" style={{ gap: 6, padding: '4px 8px 4px 12px', borderRadius: 999, background: 'var(--bg)', border: '1px solid var(--border)' }}>
                <span className="tiny" style={{ fontWeight: 600 }}>{pretty(n)}</span>
                <button type="button" className="btn btn-xs btn-ghost" aria-label={`Remove ${pretty(n)}`} onClick={() => save(list.filter((x) => x !== n))} style={{ padding: 2 }}><Icon name="close" size={13} /></button>
              </span>
            ))}
            {!list.length && (
              <span className="tiny" style={{ color: fallback ? 'var(--accent-ink)' : 'var(--warn-ink)' }}>
                {fallback ? `Locked to your forwarding number ${pretty(fallback)} until you add numbers here.` : 'No number yet — commands are blocked until you add one.'}
              </span>
            )}
          </div>
          <div className="inline" style={{ gap: 6, flexWrap: 'wrap' }}>
            <input className="input" type="tel" value={draft} onChange={(e) => { setDraft(e.target.value); setErr(''); }}
              onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Phone number" style={{ maxWidth: 220, minHeight: 36 }} aria-label="Phone number to allow" />
            <button type="button" className="btn btn-sm" onClick={add}>Add number</button>
          </div>
        </>
      )}
      {err && <span className="tiny" style={{ color: 'var(--warn-ink)' }}>{err}</span>}
    </section>
  );
}
