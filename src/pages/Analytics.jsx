// Analytics: how Zoe's posts did. A spreadsheet of posts that went out with likes, comments and
// engagement, so you can see what worked and pick what to post again. Filter by week / month / year
// or a custom date range. (Replaces the old Sheets & files tab.)
import { useEffect, useMemo, useState } from 'react';
import { PageHeader, Icon } from '../components/ui.jsx';
import { getAnalytics } from '../api/client.js';

const PLATFORM = { youtube: 'YouTube', youtubeshorts: 'YouTube Shorts', tiktok: 'TikTok', instagram: 'Instagram', facebook: 'Facebook', x: 'X', linkedin: 'LinkedIn' };
const PERIODS = [['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly'], ['custom', 'Custom range']];
const DAYS = { week: 7, month: 30, year: 365 };
const iso = (d) => d.toISOString().slice(0, 10);
const num = (n) => (n == null ? '—' : n.toLocaleString());

export default function Analytics() {
  const [period, setPeriod] = useState('month');
  const today = iso(new Date());
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5)));
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [sort, setSort] = useState({ key: 'engagement', dir: -1 });

  const range = useMemo(() => {
    if (period === 'custom') return { from, to };
    return { from: iso(new Date(Date.now() - DAYS[period] * 864e5)), to: today };
  }, [period, from, to, today]);

  useEffect(() => { let live = true; getAnalytics(range).then((d) => live && setData(d)).catch(() => live && setData({ posts: [], metricsAvailable: false })); return () => { live = false; }; }, [range.from, range.to]); // eslint-disable-line

  const posts = data?.posts || [];
  const totals = useMemo(() => posts.reduce((a, p) => ({
    posts: a.posts + 1, likes: a.likes + (p.likes || 0), comments: a.comments + (p.comments || 0), engagement: a.engagement + (p.engagement || 0),
  }), { posts: 0, likes: 0, comments: 0, engagement: 0 }), [posts]);

  const sorted = useMemo(() => {
    const arr = [...posts];
    arr.sort((a, b) => {
      let x = a[sort.key], y = b[sort.key];
      if (sort.key === 'at') { x = new Date(x); y = new Date(y); }
      if (sort.key === 'platform' || sort.key === 'caption') return String(x).localeCompare(String(y)) * sort.dir;
      return ((x ?? -1) - (y ?? -1)) * sort.dir;
    });
    return arr;
  }, [posts, sort]);
  const by = (key) => setSort((s) => ({ key, dir: s.key === key ? -s.dir : -1 }));
  const arrow = (key) => (sort.key === key ? (sort.dir < 0 ? ' ↓' : ' ↑') : '');

  const COLS = [['at', 'Date'], ['platform', 'Platform'], ['caption', 'Post'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['engagement', 'Engagement']];
  const tile = (label, val) => (
    <div className="card card-pad stack" style={{ '--gap': '2px', flex: '1 1 130px' }}>
      <span className="tiny muted">{label}</span>
      <strong style={{ font: '700 24px var(--display)' }}>{val.toLocaleString()}</strong>
    </div>
  );

  return (
    <>
      <PageHeader title="Analytics" sub="How your posts did. Sort the table to see what got the most likes, comments and engagement — then post more like it." />

      {/* Period */}
      <div className="inline" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {PERIODS.map(([v, l]) => (
          <button key={v} type="button" className="chip chip-sm" aria-pressed={period === v} onClick={() => setPeriod(v)}>{l}</button>
        ))}
        {period === 'custom' && (
          <span className="inline" style={{ gap: 6 }}>
            <input type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} style={{ minHeight: 34, maxWidth: 160 }} />
            <span className="tiny muted">to</span>
            <input type="date" className="input" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} style={{ minHeight: 34, maxWidth: 160 }} />
          </span>
        )}
      </div>

      {/* Summary */}
      <div className="inline" style={{ gap: 12, flexWrap: 'wrap' }}>
        {tile('Posts', totals.posts)}{tile('Likes', totals.likes)}{tile('Comments', totals.comments)}{tile('Engagement', totals.engagement)}
      </div>

      {data && !data.metricsAvailable && posts.length > 0 && (
        <div className="small" style={{ padding: '10px 14px', borderRadius: 10, background: 'var(--warn-soft)', color: 'var(--warn-ink)', lineHeight: 1.5 }}>
          These are the posts that went out. Like/comment counts are collected as each platform's reader is added — they'll fill in here.
        </div>
      )}

      {/* Spreadsheet of posts */}
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head inline between">
          <span className="inline" style={{ gap: 8 }}><Icon name="sheets" color="var(--accent)" /><h2 className="h2" style={{ fontSize: 15 }}>Posts that went out</h2></span>
          <span className="tiny muted">{posts.length} post{posts.length === 1 ? '' : 's'}</span>
        </div>
        {posts.length === 0 ? (
          <div className="card-row muted small">No posts in this range yet.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {COLS.map(([k, l]) => (
                    <th key={k} onClick={() => by(k)} style={{ textAlign: k === 'caption' || k === 'platform' ? 'left' : 'right', padding: '10px 14px', cursor: 'pointer', whiteSpace: 'nowrap', color: sort.key === k ? 'var(--accent-ink)' : 'var(--muted)', fontWeight: 600 }}>{l}{arrow(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map((p) => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{new Date(p.at).toLocaleDateString([], { month: 'short', day: 'numeric' })}</td>
                    <td style={{ padding: '9px 14px' }}>{PLATFORM[p.platform] || p.platform}</td>
                    <td style={{ padding: '9px 14px', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={p.caption}>{p.caption || <span className="muted">({p.media})</span>}</td>
                    <td style={{ padding: '9px 14px', textAlign: 'right' }}>{num(p.likes)}</td>
                    <td style={{ padding: '9px 14px', textAlign: 'right' }}>{num(p.comments)}</td>
                    <td style={{ padding: '9px 14px', textAlign: 'right' }}>{num(p.shares)}</td>
                    <td style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 700 }}>{num(p.engagement)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
