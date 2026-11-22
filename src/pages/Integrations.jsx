import { useState } from 'react';
import { useStore } from '../store.jsx';
import { APPS } from '../data/mockData.js';
import { Chips, PageHeader } from '../components/ui.jsx';

const CATS = ['All', 'Calendar', 'Phone', 'Email', 'CRM', 'Accounting', 'Support', 'Social', 'Ads', 'Marketing', 'Hiring'];
const TONE = { Calendar: 'accent', Phone: 'blue', Email: 'blue', CRM: 'purple', Accounting: 'warn', Support: 'pink', Social: 'pink', Ads: 'danger', Marketing: 'pink', Hiring: 'accent' };
const mono = (name) => name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();

function AppCard({ app, connected, onToggle }) {
  return (
    <article className="card stack" style={{ padding: 18 }}>
      <div className="inline" style={{ flexWrap: 'nowrap', gap: 12 }}>
        <span aria-hidden="true" className={`avatar tone-${TONE[app.cat]}`} style={{ width: 40, height: 40, borderRadius: 10, fontSize: 15 }}>{mono(app.name)}</span>
        <div className="stack grow" style={{ '--gap': '2px' }}><span className="h3">{app.name}</span><span className="tiny muted">{app.cat}</span></div>
        {connected && <span className="pill tone-accent">Connected</span>}
      </div>
      {connected && <span className="small ink2">Used by {app.usedBy || 'nobody yet'}</span>}
      <div className="inline">
        {app.cat === 'Hiring'
          ? <a href="#/hiring" className="btn btn-sm" style={connected ? undefined : { color: 'var(--accent)', borderColor: 'var(--accent)' }}>{connected ? 'Manage' : 'Connect'}</a>
          : app.cat === 'Ads'
          ? <a href={`#/ads${connected ? '' : '?connect=' + app.id}`} className="btn btn-sm" style={connected ? undefined : { color: 'var(--accent)', borderColor: 'var(--accent)' }}>{connected ? 'Manage' : 'Connect'}</a>
          : app.cat === 'Email'
          ? <a href="#/email" className="btn btn-sm" style={connected ? undefined : { color: 'var(--accent)', borderColor: 'var(--accent)' }}>{connected ? 'Manage' : 'Connect'}</a>
          : app.cat === 'Social'
          ? <a href={`#/social${connected ? '' : '?connect=' + app.id}`} className="btn btn-sm" style={connected ? undefined : { color: 'var(--accent)', borderColor: 'var(--accent)' }}>{connected ? 'Manage' : 'Connect'}</a>
          : connected
          ? <><button type="button" className="btn btn-sm">Permissions</button><button type="button" className="btn btn-sm btn-ghost btn-text-danger" onClick={onToggle}>Disconnect</button></>
          : <button type="button" className="btn btn-sm" style={{ color: 'var(--accent)', borderColor: 'var(--accent)' }} onClick={onToggle}>Connect</button>}
      </div>
    </article>
  );
}

// onlyCat: show just one category, without the page header (e.g. "Hiring" on Hana's page).
// Hiring apps and site tabs live on the HR and Social Media Manager pages, not here.
const MOVED = ['Hiring'];

export default function Integrations({ onlyCat }) {
  const { state, actions } = useStore();
  const [cat, setCat] = useState('All');
  const shown = APPS.filter((a) => (onlyCat ? a.cat === onlyCat : !MOVED.includes(a.cat) && (cat === 'All' || a.cat === cat)));
  const EMAIL_PROVIDER = { gmail: 'google', outlook: 'microsoft' };
  const isOn = (a) => (a.cat === 'Social' ? !!state.social[a.id]
    : a.cat === 'Hiring' ? !!state.hiringApps[a.id]
    : a.cat === 'Ads' ? !!state.adAccounts[a.id]
    : a.cat === 'Email' ? state.mailboxes.some((m) => m.provider === EMAIL_PROVIDER[a.id])
    : state.apps[a.id]);
  const connected = shown.filter(isOn);
  const available = shown.filter((a) => !isOn(a));

  if (onlyCat) {
    return (
      <>
        <PageHeader title={`${onlyCat} apps`} sub="Hiring software sends your jobs to Indeed, LinkedIn, ZipRecruiter, Glassdoor and more, and brings applicants back in." />
        <section aria-label={`Connected ${onlyCat} apps`} className="grid-auto">
          {[...shown.filter(isOn).map((a) => <AppCard key={a.id} app={a} connected onToggle={() => actions.setApp(a.id, false)} />),
            ...shown.filter((a) => !isOn(a)).map((a) => <AppCard key={a.id} app={a} onToggle={() => actions.setApp(a.id, true)} />)]}
        </section>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Connected apps" sub="The tools your AI team works in. Connect once and every role that needs it can use it, within the limits you set." />
      <Chips label="Category" options={CATS.filter((c) => !MOVED.includes(c))} value={cat} onChange={setCat} />
      <section aria-labelledby="conn-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="conn-h" className="h2">Connected ({connected.length})</h2>
        <div className="grid-auto">{connected.map((a) => <AppCard key={a.id} app={a} connected onToggle={() => actions.setApp(a.id, false)} />)}</div>
      </section>
      <section aria-labelledby="avail-h" className="stack" style={{ '--gap': '14px' }}>
        <h2 id="avail-h" className="h2">Available</h2>
        <div className="grid-auto">{available.map((a) => <AppCard key={a.id} app={a} onToggle={() => actions.setApp(a.id, true)} />)}</div>
      </section>
      <section aria-labelledby="build-h" className="inline between" style={{ background: 'var(--ink)', color: '#fff', borderRadius: 16, padding: 28, gap: 20 }}>
        <div className="stack" style={{ flex: '1 1 380px', '--gap': '6px' }}>
          <h2 id="build-h" style={{ font: '600 22px var(--display)' }}>Don’t see your app?</h2>
          <p style={{ color: '#D6D3CB', lineHeight: 1.55 }}>Connect any tool with an API or webhook. New tools show up as duties every role can use.</p>
        </div>
        <div className="inline"><button type="button" className="btn" style={{ background: 'transparent', color: '#fff', borderColor: '#5B606B' }}>Request an app</button><button type="button" className="btn">Connect with API / webhook</button></div>
      </section>
    </>
  );
}
