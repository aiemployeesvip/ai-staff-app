// Zoe's Telnyx porting tab: fills in a Letter of Authorization (LOA) to move a phone number to Telnyx.
// Telnyx (and every carrier) needs a signed LOA that matches your current carrier's account exactly.
// This builds the document for you to review, sign and upload in the Telnyx portal yourself. It does NOT
// submit anything or connect to Telnyx. The draft is saved only in this browser.
import { useState } from 'react';
import { Icon } from './ui.jsx';

const BLANK = {
  businessName: '', signerName: '', signerTitle: '', serviceAddress: '', city: '', state: '', zip: '',
  currentCarrier: '', accountNumber: '', btn: '', pin: '', numbers: '', date: new Date().toISOString().slice(0, 10),
};
const KEY = 'telnyx-loa-draft';
const load = () => { try { return { ...BLANK, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...BLANK }; } };
const fmtDate = (d) => { try { return new Date(`${d}T00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }); } catch { return d; } };
const numberList = (s) => s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);

/** The LOA as plain text. */
export function loaText(f) {
  const nums = numberList(f.numbers);
  return [
    'LETTER OF AUTHORIZATION (LOA)',
    'For the porting / transfer of telephone numbers',
    '',
    `Date: ${fmtDate(f.date)}`,
    '',
    `I, ${f.signerName || '[authorized signer]'}, ${f.signerTitle ? `${f.signerTitle}, ` : ''}am authorized to act on behalf of:`,
    '',
    `  Account holder / business: ${f.businessName || '[business legal name]'}`,
    `  Service address: ${[f.serviceAddress, f.city, f.state, f.zip].filter(Boolean).join(', ') || '[service address]'}`,
    '',
    'I authorize Telnyx LLC to act as my agent to transfer the telephone number(s) listed below',
    'from my current service provider to Telnyx, and I authorize my current provider to release them.',
    '',
    `  Current service provider: ${f.currentCarrier || '[current carrier]'}`,
    `  Account number with current provider: ${f.accountNumber || '[account number]'}`,
    `  Billing telephone number (BTN): ${f.btn || '[main/billing number]'}`,
    ...(f.pin ? [`  Account PIN / passcode: ${f.pin}`] : []),
    '',
    '  Telephone number(s) to transfer:',
    ...(nums.length ? nums.map((n) => `    • ${n}`) : ['    • [numbers to port]']),
    '',
    'The information above matches my current provider’s records (name, address and account details).',
    'I understand this request may affect services tied to these numbers.',
    '',
    '',
    `Authorized signature: ______________________________    Date: ${fmtDate(f.date)}`,
    '',
    `Printed name: ${f.signerName || ''}`,
    `Title: ${f.signerTitle || ''}`,
    `Business: ${f.businessName || ''}`,
  ].join('\n');
}

export default function PortingLOA() {
  const [f, setF] = useState(load);
  const [saved, setSaved] = useState('');
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const flash = (m) => { setSaved(m); setTimeout(() => setSaved(''), 3000); };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(f)); flash('Draft saved in this browser.'); } catch { flash('Couldn’t save in this browser.'); } };
  const missing = [
    !f.businessName.trim() && 'the business name',
    !f.signerName.trim() && 'who’s signing',
    !f.serviceAddress.trim() && 'the service address',
    !f.currentCarrier.trim() && 'the current carrier',
    !f.accountNumber.trim() && 'the account number',
    !numberList(f.numbers).length && 'at least one number to port',
  ].filter(Boolean);

  const download = () => {
    const blob = new Blob([loaText(f)], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Telnyx-LOA-${(f.businessName || 'business').replace(/[^a-z0-9]+/gi, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const print = () => {
    const w = window.open('', '_blank', 'width=720,height=900');
    if (!w) return;
    w.document.title = 'Telnyx Letter of Authorization';
    const pre = w.document.createElement('pre');
    pre.style.cssText = 'font: 13px/1.6 ui-monospace, monospace; white-space: pre-wrap; padding: 40px';
    pre.textContent = loaText(f);
    w.document.body.append(pre);
    w.focus(); w.print();
  };

  const Field = ({ k, label, ph, wide, hint }) => (
    <label className="field" style={{ flex: wide ? '1 1 100%' : '1 1 200px' }}>
      <span className="field-label">{label}</span>
      <input className="input" value={f[k]} onChange={set(k)} placeholder={ph} />
      {hint && <span className="tiny muted">{hint}</span>}
    </label>
  );

  return (
    <div className="stack" style={{ '--gap': '20px' }}>
      <div className="inline small" style={{ gap: 10, padding: '12px 14px', borderRadius: 10, background: 'var(--bg)', border: '1px solid var(--border)', lineHeight: 1.5, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
        <Icon name="check" size={16} strokeWidth={3} style={{ flex: '0 0 auto', marginTop: 2 }} />
        <span><strong>This fills in your Letter of Authorization. It doesn’t submit anything.</strong> You review it, sign it, and upload it in the Telnyx portal (Numbers → Porting) yourself, with a recent bill from your current carrier. The draft is saved only in this browser.</span>
      </div>

      <section aria-labelledby="loa-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="loa-h" className="h2">Number porting — Letter of Authorization</h2>
            <span className="small muted">Everything must match your current carrier’s records exactly, or the port is rejected.</span>
          </div>
        </div>
        <div className="stack" style={{ padding: '18px 24px', '--gap': '16px' }}>
          <div className="stack" style={{ '--gap': '8px' }}>
            <span className="label-caps">Your business (as the current carrier has it)</span>
            <div className="inline" style={{ gap: 12 }}>
              {Field({ k: 'businessName', label: 'Business legal name', ph: 'Acme Inc.' })}
              <div className="inline" style={{ gap: 12, flex: '1 1 200px' }}>
                {Field({ k: 'signerName', label: 'Authorized signer', ph: 'Full name' })}
                {Field({ k: 'signerTitle', label: 'Title', ph: 'Owner' })}
              </div>
            </div>
            <div className="inline" style={{ gap: 12 }}>
              {Field({ k: 'serviceAddress', label: 'Service street address', ph: '123 Main St', wide: false })}
              {Field({ k: 'city', label: 'City', ph: 'City' })}
              {Field({ k: 'state', label: 'State', ph: 'ST' })}
              {Field({ k: 'zip', label: 'ZIP', ph: '00000' })}
            </div>
          </div>
          <div className="stack" style={{ '--gap': '8px' }}>
            <span className="label-caps">Current carrier</span>
            <div className="inline" style={{ gap: 12 }}>
              {Field({ k: 'currentCarrier', label: 'Current carrier', ph: 'e.g. AT&T, Verizon' })}
              {Field({ k: 'accountNumber', label: 'Account number', ph: 'From a recent bill' })}
            </div>
            <div className="inline" style={{ gap: 12 }}>
              {Field({ k: 'btn', label: 'Billing / main number (BTN)', ph: '(555) 123-4567' })}
              {Field({ k: 'pin', label: 'Account PIN / passcode', ph: 'If your carrier set one', hint: 'Many carriers (especially mobile) require this to port.' })}
            </div>
          </div>
          <label className="field">
            <span className="field-label">Number(s) to port</span>
            <textarea className="textarea" rows={3} value={f.numbers} onChange={set('numbers')} placeholder="One per line, e.g.&#10;(555) 123-4567&#10;(555) 123-4568" />
            <span className="tiny muted">Port the main number last if services depend on it. Don’t cancel your current service until the port completes.</span>
          </label>
          <div className="inline" style={{ gap: 12 }}>
            <label className="field" style={{ flex: '0 1 200px' }}>
              <span className="field-label">Date</span>
              <input className="input" type="date" value={f.date} onChange={set('date')} />
            </label>
          </div>
        </div>
      </section>

      <section aria-labelledby="prev-h" className="card">
        <div className="card-head">
          <div className="stack" style={{ '--gap': '2px' }}>
            <h2 id="prev-h" className="h2">Preview</h2>
            {missing.length > 0 && <span className="small" style={{ color: 'var(--warn-ink)' }}>Still needed: {missing.join(', ')}.</span>}
          </div>
          <div className="inline" style={{ gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={save}>Save draft</button>
            <button type="button" className="btn btn-sm" onClick={download}>Download .txt</button>
            <button type="button" className="btn btn-sm btn-primary" onClick={print}>Print / Save PDF</button>
          </div>
        </div>
        <pre className="small" style={{ margin: 0, padding: 24, whiteSpace: 'pre-wrap', fontFamily: 'ui-monospace, monospace', lineHeight: 1.6 }}>{loaText(f)}</pre>
        {saved && <div role="status" className="small" style={{ padding: '0 24px 16px', color: 'var(--accent-ink)' }}>{saved}</div>}
      </section>

      <p className="tiny muted" style={{ lineHeight: 1.5 }}>
        After you upload the LOA and a recent bill in Telnyx, porting usually takes a few business days (mobile numbers can be faster). Keep your current service active until Telnyx confirms the port is done.
      </p>
    </div>
  );
}
