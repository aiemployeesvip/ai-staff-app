import { AUDIT } from '../data/mockData.js';
import { PageHeader } from '../components/ui.jsx';

const TONE = { Call: 'accent', Email: 'blue', Approval: 'warn', Money: 'danger', Setting: 'purple' };

export default function AuditLog() {
  return (
    <>
      <PageHeader title="Audit log" sub="A permanent record of everything your AI team did, who approved it and what was said. Entries can’t be edited or deleted.">
        <button type="button" className="btn">Export CSV</button>
      </PageHeader>
      <div className="inline" style={{ gap: 12, alignItems: 'flex-end' }}>
        <div className="field" style={{ flex: '2 1 260px' }}><label htmlFor="a-search">Search</label><input id="a-search" type="search" className="input" placeholder="Name, phone, email, invoice number…" /></div>
        <div className="field" style={{ flex: '1 1 160px' }}><label htmlFor="a-date">Date</label><select id="a-date" className="select"><option>Today</option><option>Last 7 days</option><option>Last 30 days</option></select></div>
      </div>
      <section aria-label="Log entries" className="card" style={{ overflow: 'hidden' }}>
        <div className="table-wrap">
          <table style={{ minWidth: 700 }}>
            <thead><tr><th>Time</th><th>Who</th><th>Action</th><th>Type</th><th>Approved by</th></tr></thead>
            <tbody>
              {AUDIT.map((e) => (
                <tr key={e.id}>
                  <td className="muted" style={{ whiteSpace: 'nowrap' }}>{e.time}</td>
                  <td style={{ fontWeight: 600 }}>{e.who}</td>
                  <td>{e.what}</td>
                  <td><span className={`pill tone-${TONE[e.type]}`}>{e.type}</span></td>
                  <td className="ink2">{e.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
