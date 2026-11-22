// Create employee: name an AI employee, give them ONE website they must work on,
// and describe what they should do there. They join the team with that site as their Site tab.
import { useState } from 'react';
import { allRoles, useStore } from '../store.jsx';
import { PageHeader, Icon } from '../components/ui.jsx';

const TONES = ['blue', 'purple', 'teal', 'amber', 'pink', 'gray'];
const NAMES = ['Riley', 'Jade', 'Nova', 'Rowan', 'Ellis', 'Iris', 'Kai', 'Leo', 'Wren', 'Arlo', 'Remy', 'Sage'];
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'role';

function checkUrl(url) {
  try {
    const u = new URL(String(url).trim().replace(/^(?!https?:\/\/)/, 'https://'));
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch { return null; }
}

export default function CreateEmployee() {
  const { state, actions } = useStore();
  const taken = new Set(state.team.map((m) => m.name.toLowerCase()));
  const [f, setF] = useState(() => ({
    title: '', name: NAMES.find((n) => !taken.has(n.toLowerCase())) || '', website: '', description: '',
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const create = async () => {
    setError('');
    const title = f.title.trim(), name = f.name.trim(), description = f.description.trim();
    if (title.length < 3) return setError('Give the employee a role, like “Inventory Manager”.');
    if (!name) return setError('Give your new AI employee a name.');
    if (taken.has(name.toLowerCase())) return setError(`Someone on your team is already called ${name}.`);
    const href = checkUrl(f.website);
    if (!href) return setError('Add the website this employee will work on (a full web address).');
    if (description.length < 10) return setError('Describe what they should do on that website.');

    setBusy(true);
    try {
      const siteName = new URL(href).hostname.replace(/^www\./, '');
      const siteId = `custom-${slug(siteName)}-${Math.random().toString(36).slice(2, 6)}`;
      const site = { id: siteId, name: siteName, url: href };

      // Turn the description into a few duty lines for the employee's page.
      const duties = description.split(/\n|(?<=\.)\s+/).map((d) => d.replace(/^\s*[-*•\d.)]+\s*/, '').trim()).filter((d) => d.length > 3).slice(0, 6);

      let roleId = `custom-${slug(title)}`; let k = 2;
      while (allRoles(state).some((r) => r.id === roleId)) roleId = `custom-${slug(title)}-${k++}`;
      let memberId = slug(name); k = 2;
      while (state.team.some((m) => m.id === memberId)) memberId = `${slug(name)}-${k++}`;
      const tone = TONES[state.customRoles.length % TONES.length];

      const role = {
        id: roleId, initial: title[0].toUpperCase(), name: title, group: 'Created by you', tone,
        blurb: duties[0] || description.slice(0, 80), duties: duties.length ? duties : [description],
        apps: [siteName], sites: [siteId], siteNames: [siteName], extraSites: [site],
        description, siteInstruction: description, askPublic: true, askSpend: true, custom: true,
      };
      const member = { id: memberId, name, roleId, role: title, initial: title[0].toUpperCase(), tone, status: 'working', today: 'Just joined · getting set up', hours: 0 };

      // Desktop app: register the site so its Site tab can open.
      try { await window.desktop?.addCustomSite?.(site.id, site.name, site.url); } catch { /* registered again when the tab opens */ }

      actions.createRole(role, member);
      window.location.hash = `#/member/${memberId}?tab=${encodeURIComponent('Site tabs')}`;
    } finally {
      setBusy(false);
    }
  };

  const preview = checkUrl(f.website);

  return (
    <>
      <PageHeader title="Create an AI employee" sub="Give them a website to work on and tell them what to do there. They join your team right away." />

      <section className="card card-pad stack" style={{ '--gap': '20px', maxWidth: 640 }}>
        <div className="field">
          <label htmlFor="ce-title">What's their job?</label>
          <input id="ce-title" className="input" placeholder="e.g. Inventory Manager" value={f.title} onChange={set('title')} />
        </div>

        <div className="field">
          <label htmlFor="ce-name">Employee name</label>
          <input id="ce-name" className="input" placeholder="e.g. Riley" value={f.name} onChange={set('name')} />
        </div>

        <div className="field">
          <label htmlFor="ce-website">Website they'll work on <span style={{ color: 'var(--danger-ink)' }}>*</span></label>
          <input id="ce-website" className="input" type="url" placeholder="https://" value={f.website} onChange={set('website')} />
          <span className="tiny muted">
            {preview ? `Site tab: ${new URL(preview).hostname.replace(/^www\./, '')}` : 'This becomes their Site tab. They sign in once on this computer, then work there.'}
          </span>
        </div>

        <div className="field">
          <label htmlFor="ce-desc">What should they do on that website? <span style={{ color: 'var(--danger-ink)' }}>*</span></label>
          <textarea id="ce-desc" className="textarea" rows={5}
            placeholder="e.g. Check new orders every morning, update stock counts, flag anything that's running low, and draft restock requests for my OK."
            value={f.description} onChange={set('description')} />
        </div>

        {error && (
          <div role="alert" className="small" style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--danger-soft)', color: 'var(--danger-ink)', lineHeight: 1.5 }}>
            {error}
          </div>
        )}

        <div className="inline" style={{ gap: 10 }}>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={create}>
            <Icon name="plus" size={16} />{busy ? 'Creating…' : 'Create employee'}
          </button>
          <a href="#/team" className="btn btn-ghost">Cancel</a>
        </div>
      </section>
    </>
  );
}
