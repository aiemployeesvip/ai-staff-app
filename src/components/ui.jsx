// Small reusable building blocks used across pages.
import { createContext, useContext } from 'react';
import { TONES } from '../data/mockData.js';

const ICONS = {
  team: <><circle cx="9" cy="8" r="4" /><path d="M2 21c0-4 3-6 7-6s7 2 7 6" /><path d="M17 11a3 3 0 1 0 0-6" /><path d="M22 21c0-3-2-5-5-5.5" /></>,
  chat: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />,
  check: <path d="M20 6 9 17l-5-5" />,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  reports: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18" /><path d="M8 3v4" /><path d="M16 3v4" /></>,
  sheets: <><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M3 9h18" /><path d="M3 15h18" /><path d="M9 3v18" /></>,
  book: <><path d="M4 4h10a4 4 0 0 1 4 4v12H8a4 4 0 0 1-4-4z" /><path d="M8 8h6" /><path d="M8 12h6" /></>,
  play: <polygon points="7 4 20 12 7 20 7 4" />,
  link: <><path d="M9 7H6a4 4 0 0 0 0 8h3" /><path d="M15 7h3a4 4 0 0 1 0 8h-3" /><path d="M8 11h8" /></>,
  file: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M8 13h8" /><path d="M8 17h5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  pause: <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>,
  back: <path d="M15 18l-6-6 6-6" />,
  next: <path d="M9 18l6-6-6-6" />,
  arrow: <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  upload: <><path d="M12 16V4" /><path d="M6 10l6-6 6 6" /><path d="M4 20h16" /></>,
  star: <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
  up: <path d="M6 15l6-6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  list: <><path d="M9 6h12" /><path d="M9 12h12" /><path d="M9 18h12" /><path d="M4 6l1 1 2-2" /><path d="M4 12l1 1 2-2" /><path d="M4 18l1 1 2-2" /></>,
  share: <><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4" /><path d="M15.4 6.5l-6.8 4" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>,
  megaphone: <><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1z" /><path d="M16 8a5 5 0 0 1 0 8" /><path d="M19 5a9 9 0 0 1 0 14" /></>,
  briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" /><path d="M3 13h18" /></>,
  card: <><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /><path d="M6 15h4" /></>,
  food: <><path d="M5 3v8a3 3 0 0 0 3 3v7" /><path d="M8 3v6" /><path d="M11 3v8a3 3 0 0 1-3 3" /><path d="M18 21V3c-2 1-3.5 3.5-3.5 7s1.5 4 3.5 4" /></>,
  cursor: <><path d="M4 4l7 17 2.5-7.5L21 11z" /><path d="M14 14l6 6" /></>,
  close: <><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  phone: <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3-8.6A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.4-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />,
  'check-circle': <><circle cx="12" cy="12" r="9" /><path d="M8.5 12.5l2.5 2.5 5-5" /></>,
  mic: <><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /><path d="M8 21h8" /></>,
};

export function Icon({ name, size = 18, strokeWidth = 2, fill = 'none', color = 'currentColor', style }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color}
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" style={style}>
      {ICONS[name]}
    </svg>
  );
}

export function Avatar({ person, size = 44 }) {
  const t = TONES[person.tone] || TONES.gray;
  return (
    <span aria-hidden="true" className="avatar"
      style={{ width: size, height: size, background: t.bg, color: t.ink, fontSize: size * 0.38, borderRadius: size * 0.27 }}>
      {person.initial}
    </span>
  );
}

const STATUS = {
  working: { label: 'Working', cls: 'tone-accent' },
  paused: { label: 'Paused', cls: 'tone-gray' },
  off: { label: 'Off hours', cls: 'tone-blue' },
};

export function StatusPill({ status, pausedAll }) {
  const s = pausedAll ? { label: 'Paused (all)', cls: 'tone-danger' } : STATUS[status] || STATUS.paused;
  return <span className={`pill ${s.cls}`}><span className="dot" />{s.label}</span>;
}

export function Pill({ tone = 'gray', children }) {
  return <span className={`pill tone-${tone}`}>{children}</span>;
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" onClick={() => onChange(!checked)}>
      <span className="track"><span className="knob" /></span>
    </button>
  );
}

export function Tabs({ tabs, value, onChange, label }) {
  return (
    <div role="tablist" aria-label={label} className="tabs">
      {tabs.map((t) => {
        const name = typeof t === 'string' ? t : t.label;
        return (
          <button key={name} type="button" role="tab" aria-selected={value === name} className="tab" onClick={() => onChange(name)}>
            {name}
            {t.count != null && <span className="pill tone-gray">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Chips({ options, value, onChange, label, small }) {
  return (
    <div role="group" aria-label={label} className="inline">
      {options.map((o) => (
        <button key={o} type="button" className={`chip${small ? ' chip-sm' : ''}`} aria-pressed={o === value} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

export function AutoAsk({ ask, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="seg">
      <button type="button" aria-pressed={!ask} onClick={() => onChange(false)}>On its own</button>
      <button type="button" className="ask" aria-pressed={ask} onClick={() => onChange(true)}>Ask me first</button>
    </div>
  );
}

// When a page is shown inside an employee's tab (e.g. Ads inside Max's page), its title becomes a section heading.
export const EmbeddedContext = createContext(false);

export function PageHeader({ title, sub, children }) {
  const embedded = useContext(EmbeddedContext);
  return (
    <header className="inline between" style={{ alignItems: 'flex-end', gap: 16 }}>
      <div className="stack" style={{ '--gap': '6px' }}>
        {embedded ? <h2 style={{ font: '600 22px var(--display)' }}>{title}</h2> : <h1 className="page-title">{title}</h1>}
        {sub && <p className="page-sub">{sub}</p>}
      </div>
      {children && <div className="inline" style={{ '--gap': '12px' }}>{children}</div>}
    </header>
  );
}

export function Progress({ value, label }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="progress">
      <div style={{ width: `${value}%` }} />
    </div>
  );
}

export function StatTile({ label, value, note }) {
  return (
    <div className="card card-pad stack" style={{ '--gap': '6px' }}>
      <span className="small muted" style={{ fontWeight: 500 }}>{label}</span>
      <span className="display-num">{value}</span>
      {note && <span className="small ink2">{note}</span>}
    </div>
  );
}

// "1:42 PM"-style time from a decimal hour (13.5 -> 1:30 PM)
export function fmtHour(h) {
  const hr = Math.floor(h);
  const m = Math.round((h - hr) * 60);
  const ap = hr >= 12 ? 'PM' : 'AM';
  const h12 = hr > 12 ? hr - 12 : hr;
  return `${h12}${m ? ':' + String(m).padStart(2, '0') : ''} ${ap}`;
}
