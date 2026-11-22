import { useEffect, useState } from 'react';
import { useStore, memberById, memberTasks, nowLine } from '../store.jsx';
import { Link } from '../router.jsx';
import { MEMBER_DETAIL, SHEET_NAMES, TEAM_DAY } from '../data/mockData.js';
import { Avatar, Chips, EmbeddedContext, Icon, Progress, StatusPill, Tabs, fmtHour } from '../components/ui.jsx';
import SocialComposer from './SocialComposer.jsx';
import Ads from './Ads.jsx';
import Hiring from './Hiring.jsx';
import Reports from './Reports.jsx';
import BrowserAgent from './BrowserAgent.jsx';
import Integrations from './Integrations.jsx';
import SiteTabs from '../components/SiteTabs.jsx';
import Products, { productsNeedingYou } from '../components/Products.jsx';
import BetLines from '../components/BetLines.jsx';
import VideoStudio from '../components/VideoStudio.jsx';
import CreatorStudio from '../components/CreatorStudio.jsx';
import { TextStudio, ImageStudio, AudioStudio, VideoStudioAI, ThreeDStudio, AnimationStudio } from '../components/MediaStudios.jsx';
import ImageEditor from '../components/ImageEditor.jsx';
import GpuSetup from '../components/GpuSetup.jsx';
import ResearchChat from '../components/ResearchChat.jsx';
import ShoppingChat from '../components/ShoppingChat.jsx';
import GroceryChat from '../components/GroceryChat.jsx';
import GroceryList from '../components/GroceryList.jsx';
import CryptoChat from '../components/CryptoChat.jsx';
import ServicesChat from '../components/ServicesChat.jsx';
import PortingLOA from '../components/PortingLOA.jsx';
import MessagesInbox from './MessagesInbox.jsx';
import NotificationsTab from './NotificationsTab.jsx';
import ManagedSiteTabs from './ManagedSiteTabs.jsx';
import ChatSignins from './ChatSignins.jsx';
import Analytics from './Analytics.jsx';
import SITES from '../data/sites.js';
import { ManagerChat } from '../components/Manager.jsx';

// Work areas that live on an employee's own page, as extra tabs.
// count(state) → a number badge on the tab (e.g. things waiting for you).
// Every employee has Site tabs: the websites their job happens on (ids from desktop/sites.cjs).
// You sign in once on this computer; the employee works in them and you can open any to check.
const byGroup = (...g) => SITES.filter((x) => g.includes(x.group)).map((x) => x.id);
export const ROLE_SITES = {
  manager: { sites: ['gcal', 'slack', 'teams', 'notion', 'asana'], intro: 'Morgan’s calendar and team tools, for scheduling and keeping everyone in step. Google Calendar shares your Google sign-in.' },
  receptionist: { sites: ['website', 'textnow', 'googlevoice', 'gcal', 'calendly'], intro: 'Ava’s customer service sites: your own website (what customers see), phone and texting, and booking. Google Voice and Google Calendar share your Google sign-in.' },
  sales: { sites: ['linkedin', 'hubspot', 'salesforce', 'apollo', 'ebay', 'craigslist', 'fbmarketplace', 'amazonseller', 'etsy', 'walmartseller', 'offerup', 'mercari', 'poshmark'], intro: 'Theo’s sales sites: leads, the CRM and the pipeline, plus the marketplaces where you sell. New listings, price changes and replies to buyers wait for your OK. Facebook Marketplace shares your Facebook sign-in.' },
  website: { sites: ['shopify', 'square', 'stripe', 'wix', 'squarespace', 'wordpress', 'webflow', 'googlesites', 'godaddy', 'squaredomains', 'porkbun'], intro: 'Mira’s website builders, online store and payment dashboards, plus domain lookup. Compare a name on GoDaddy, Square and Porkbun (usually the cheapest) before you buy. Price changes, big page changes and domain purchases wait for your OK.' },
  investments: { sites: ['metatrader', 'tradingview', 'robinhood', 'fidelity', 'schwab', 'etrade', 'ibkr', 'webull', 'yahoofinance'], intro: 'Quinn’s trading and market sites. Quinn only watches, researches and alerts you: Quinn never buys, sells or moves money. You make every trade.' },
  accountant: { sites: ['quickbooks', 'turbotax', 'zohobooks', 'xero'], intro: 'Noor’s accounting and tax sites. QuickBooks and TurboTax share one Intuit sign-in. Noor never moves money or files anything without you.' },
  social: { sites: ['instagram', 'facebook', 'tiktok', 'linkedin', 'x', 'youtube', 'gmail', 'outlookmail', 'yahoomail', 'protonmail', 'icloudmail', 'zohomail', 'aolmail', 'gmx'], intro: 'Sign in to each social account once on this computer, plus your email inboxes (Zoe sends newsletters and review requests). Gmail shares your Google sign-in; Outlook your Microsoft one.' },
  ads: { sites: ['googleads', 'metaads', 'microsoftads', 'tiktokads', 'linkedinads'], intro: 'Max’s ad dashboards, to see your campaigns the way the platforms show them. Changes that spend money go through the Ads tab, with your monthly cap.' },
  betting: { sites: ['fanduel', 'draftkings', 'betmgm', 'prizepicks', 'caesars', 'fanatics', 'bet365', 'hardrockbet', 'underdog', 'sleeper', 'actionnetwork'], intro: 'Blake’s sportsbooks and pick’em apps. Blake reads lines and your bet history here, and never places a bet, deposits or withdraws: you do that yourself. Only sign in where sports betting is legal for you.' },
  formation: { sites: byGroup('Business formation', 'Secretary of State', 'State revenue'), intro: 'Frank’s filing sites. Open your state’s Secretary of State to form the entity and its Department of Revenue to register for taxes; the federal and credit sites (IRS, SBA, USPTO, Experian, D&B) are at the top, with Puerto Rico and Nevis too. Frank prepares filings but never files or pays without your OK.' },
  grants: { sites: byGroup('Grants & loans'), intro: 'Grace’s grant and loan sources: federal, SBA, CDFI and more. She checks what you qualify for and the deadlines, and never submits an application without your OK.' },
  funding: { sites: [...byGroup('Funding & investors'), 'linkedin'], intro: 'Victor’s investor and crowdfunding sites. Sign in to the ones you use. He builds target lists and keeps investors updated, and never commits or signs anything without your OK.' },
  messenger: { sites: ['whatsapp', 'messenger', 'igdm', 'xdm', 'tiktokdm', 'telegram', 'discord', 'googlechat', 'slack', 'teams', 'linkedin'], intro: 'Your chat inboxes, handled by Zoe. Sign in to each once on this computer (WhatsApp and Telegram use a QR code). Facebook Messenger uses your Facebook sign-in; Instagram DMs, X Messages and TikTok Messages use those same sign-ins. Zoe drafts replies for your OK and never sends without you.' },
  crypto: { sites: ['coinbase', 'kraken', 'gemini', 'binanceus', 'cryptocom', 'robinhood', 'coinmarketcap', 'coingecko', 'tradingview', 'etherscan', 'blockchaincom', 'metamask', 'ledger', 'uniswap', 'coindesk'], intro: 'Jules’s exchanges, wallets, price trackers and block explorers. Jules only watches and alerts you: never buys, sells, sends or withdraws. Never type your wallet’s recovery (seed) phrase into any site here, and turn on two-step sign-in on every exchange. Robinhood and TradingView share Quinn’s sign-ins.' },
  services: { sites: ['angi', 'thumbtack', 'yelpdining', 'googlemaps', 'nextdoor', 'taskrabbit', 'bark', 'houzz', 'homeadvisor', 'porch', 'handy', 'carecom', 'craigslist', 'upwork', 'fiverr', 'avvo', 'zocdoc', 'psychologytoday', 'expertise', 'bbb'], intro: 'Owen’s sites for finding and hiring pros and freelancers. Owen compares reviews and quotes and checks the BBB, but books only after you say yes. Yelp and Google Maps share the same sign-ins as Rosa’s and Kai’s tabs; Craigslist is Hana’s.' },
  groceries: { sites: ['walmart', 'kroger', 'traderjoes', 'costco', 'samsclub', 'safeway', 'albertsons', 'target', 'wholefoods', 'amazonfresh', 'aldi', 'publix', 'heb', 'wegmans', 'meijer', 'foodlion', 'sprouts', 'instacart', 'shipt', 'ibotta', 'couponscom', 'flipp', 'fetch', 'krazycouponlady', 'retailmenot', 'rakuten', 'honey', 'groupon'], intro: 'Maya’s grocery stores and coupon sites. Sign in to your store accounts and clip digital coupons there (Kroger, Safeway, Target Circle…); sign in to Ibotta and Fetch for cash back. Maya never checks out without your OK. Walmart, Costco, Sam’s Club and Target share Sloane’s sign-ins; Whole Foods and Amazon Fresh use your Amazon sign-in.' },
  travel: { sites: ['googleflights', 'googlemaps', 'waze', 'applemaps', 'delta', 'american', 'united', 'southwest', 'jetblue', 'alaska', 'expedia', 'kayak', 'bookingcom', 'hotelscom', 'priceline', 'skyscanner', 'airbnb', 'vrbo', 'marriott', 'hilton', 'tripadvisor', 'enterprise', 'hertz', 'amtrak', 'uber', 'lyft', 'ticketmaster', 'seatgeek', 'stubhub', 'eventbrite'], intro: 'Kai’s maps, airlines, hotels, stays, cars and tickets. Sign in with your travel accounts and loyalty programs. Kai never books or pays without your OK. Google Maps and Flights share your Google sign-in; Uber shares one with Uber Eats.' },
  food: { sites: ['ubereats', 'doordash', 'grubhub', 'ezcater', 'instacart', 'yelpdining', 'opentable', 'resy', 'tock', 'toogoodtogo', 'caviar', 'chownow', 'slice'], intro: 'Rosa’s delivery, catering and reservation sites. Sign in with the business account that holds your company card. Orders follow your Team meals budget on Payment methods; Too Good To Go is mostly in its phone app.' },
  research: { sites: ['googlescholar', 'arxiv', 'github', 'semanticscholar', 'pubmed', 'huggingface', 'wikipedia', 'googlepatents', 'ssrn', 'biorxiv', 'jstor', 'researchgate', 'stackoverflow', 'connectedpapers'], intro: 'Elliot’s research sites. Google Scholar and GitHub open on their sign-in page: sign in once and they stay signed in (Scholar uses your Google sign-in). For more searches per minute, add a GitHub token on the Research tab. Sign in to JSTOR or your library for paywalled papers.' },
  shopping: { sites: ['amazon', 'alibaba', 'aliexpress', 'walmart', 'target', 'costco', 'samsclub', 'bestbuy', 'homedepot', 'lowes', 'staples', 'uline', 'newegg', 'wayfair', 'ebay', 'temu', 'googleshopping'], intro: 'Sloane’s stores and suppliers. Sign in with your business accounts so she sees your prices and order history. She never checks out: every purchase waits for your OK and uses your card rules.' },
  video: { sites: ['heygen', 'openart', 'runway', 'klingai', 'lumaai', 'pika', 'synthesia', 'invideo', 'capcut', 'canva', 'descript', 'veed', 'midjourney', 'elevenlabs'], intro: 'Remy’s video and image tools. Sign in to the ones you pay for; Remy makes drafts in them, and anything that uses paid credits or gets published waits for your OK.' },
  hr: { sites: ['indeed', 'craigslist', 'ziprecruiter', 'glassdoor'], intro: 'Hana’s hiring sites. Sign in once with your employer accounts so jobs can go up from your own accounts.' },
};
const siteTab = (roleId, label = 'Site tabs') => ({ label, render: () => <SiteTabs only={ROLE_SITES[roleId].sites} intro={ROLE_SITES[roleId].intro} /> });

// Work areas that live on an employee's own page, as extra tabs.
// count(state) → a number badge on the tab (e.g. things waiting for you). info: true = just a count, not "needs you".
export const ROLE_TABS = {
  manager: [
    { label: 'Talk to Morgan', render: () => <ManagerChat /> },
    siteTab('manager'),
  ],
  receptionist: [siteTab('receptionist')],
  sales: [
    { label: 'Products', render: () => <Products />, count: productsNeedingYou },
    siteTab('sales'),
  ],
  accountant: [siteTab('accountant')],
  betting: [
    { label: 'Bet lines', render: () => <BetLines /> },
    siteTab('betting'),
  ],
  video: [
    { label: 'Studio', render: () => <VideoStudio /> },
    { label: 'Creator Studio', render: () => <CreatorStudio /> },
    { label: 'Text Studio', render: () => <TextStudio /> },
    { label: 'Image Studio', render: () => <ImageStudio /> },
    { label: 'Video Studio', render: () => <VideoStudioAI /> },
    { label: '3D Studio', render: () => <ThreeDStudio /> },
    { label: 'Animation Studio', render: () => <AnimationStudio /> },
    { label: 'Audio Studio', render: () => <AudioStudio /> },
    { label: 'Image editor', render: () => <ImageEditor /> },
    { label: 'Local GPU setup', render: () => <GpuSetup /> },
    siteTab('video'),
  ],
  formation: [siteTab('formation')],
  grants: [siteTab('grants')],
  funding: [siteTab('funding')],
  crypto: [
    { label: 'Prices & chat', render: () => <CryptoChat /> },
    siteTab('crypto'),
  ],
  services: [
    { label: 'Find a pro', render: () => <ServicesChat /> },
    siteTab('services'),
  ],
  groceries: [
    { label: 'Groceries', render: () => <GroceryChat /> },
    { label: 'Grocery list', render: () => <GroceryList />, count: (s) => s.groceryList.filter((i) => !i.done).length, info: true },
    siteTab('groceries'),
  ],
  travel: [siteTab('travel')],
  food: [siteTab('food')],
  research: [
    { label: 'Research', render: () => <ResearchChat /> },
    siteTab('research'),
  ],
  shopping: [
    { label: 'Compare products', render: () => <ShoppingChat /> },
    siteTab('shopping'),
  ],
  social: [
    { label: 'Social media', render: () => <SocialComposer /> },
    { label: 'Messages', render: () => <MessagesInbox /> },
    { label: 'Notifications', render: () => <NotificationsTab sites={ROLE_SITES.social.sites} memberId="zoe" /> },
    { label: 'Site tabs', render: () => <ManagedSiteTabs only={ROLE_SITES.social.sites} intro={ROLE_SITES.social.intro} /> },
    { label: 'Chat sign-ins', render: () => <ChatSignins sites={ROLE_SITES.messenger.sites} /> },
    { label: 'Telnyx porting', render: () => <PortingLOA /> },
  ],
  ads: [{ label: 'Ads', render: (route) => <Ads route={route} /> }, siteTab('ads')],
  hr: [
    { label: 'Hire people', render: () => <Hiring />, count: (s) => s.candidates.filter((c) => c.stage === 'review').length },
    { label: 'Hiring apps', render: () => <Integrations onlyCat="Hiring" /> },
    siteTab('hr'),
  ],
  investments: [siteTab('investments')],
  website: [
    { label: 'Reports', render: () => <Reports /> },
    { label: 'Browser agent', render: () => <BrowserAgent />, count: (s) => s.agentTasks.filter((t) => ['needs-you', 'approval'].includes(t.status)).length },
    siteTab('website'),
  ],
};

const KIND = { meet: ['var(--blue-soft)', 'var(--blue-ink)'], out: ['var(--accent-soft)', 'var(--accent-ink)'], fu: ['var(--warn-soft)', 'var(--warn-ink)'] };
const STAGE = { 'New': 'gray', 'Contacted': 'blue', 'Replied': 'warn', 'Meeting booked': 'accent', 'Not interested': 'danger' };
const DAYS = [['Mon', 9], ['Tue', 10], ['Wed', 11], ['Thu', 12], ['Fri', 13]];
const SOURCE_TONE = { you: 'blue', default: 'purple', role: 'gray' };
const SOURCE_LABEL = { you: 'You asked', default: 'Default action', role: 'Regular duty' };
const HOUR = 60; // px per hour in the calendar
// Roles that have their own page in the app
const ROLE_PAGE = {
  receptionist: ['email', 'Email'],
};

// Members without full sample data get a simple version built from the team day plan.
function detailFor(member) {
  if (MEMBER_DETAIL[member.id]) return MEMBER_DETAIL[member.id];
  const day = (TEAM_DAY[member.id] || []).map(([s, e, t]) => ({ day: 0, start: s, end: e, title: t, kind: 'out' }));
  // New employees (e.g. from Create a role) start with an empty work log.
  return {
    supports: 'just joined your team', queue: [], week: [['0', 'Tasks done'], ['0', 'Waiting for you']], calendar: day,
    sheetName: SHEET_NAMES[member.id] || 'Work log', sheetColumns: ['Date', 'What', 'Result'],
    sheetRows: [],
    files: [{ type: 'XLS', name: SHEET_NAMES[member.id] || 'Work log', desc: 'Everything ' + member.name + ' does will be logged here.', updated: 'Today' }],
    activity: [{ time: 'Today', what: `Joined your team as ${member.role}`, where: 'Create a role' }],
  };
}

export default function Member({ route }) {
  const { state } = useStore();
  const member = memberById(state.team, route.param) || state.team[0];
  const d = detailFor(member);
  const { active, queued } = memberTasks(state.tasks, member.id);
  const [tab, setTab] = useState(route.query.get('tab') || 'Overview');
  // Follow links that point at a tab (e.g. #/member/max?tab=Ads), also when already on this page.
  useEffect(() => { setTab(route.query.get('tab') || 'Overview'); }, [route.param, route.query.get('tab')]); // eslint-disable-line react-hooks/exhaustive-deps
  const [stage, setStage] = useState('All');
  const rows = stage === 'All' ? d.sheetRows : d.sheetRows.filter((r) => r[3] === stage);
  // Roles you created get their Site tabs from what you picked (Create a role).
  const customRole = state.customRoles.find((r) => r.id === member.roleId);
  const roleTabs = ROLE_TABS[member.roleId] || (customRole ? [{ label: 'Site tabs', render: () => (
    <SiteTabs only={customRole.sites} extra={customRole.extraSites}
      intro={`${member.name}’s sites, from when you created the ${customRole.name} role. Sign in once on this computer.`} />
  ) }] : []);
  const roleTab = roleTabs.find((t) => t.label === tab);

  return (
    <>
      <Link to="team" className="small" style={{ fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}>
        <Icon name="back" size={16} strokeWidth={2.5} />Back to my team</Link>

      <header className="inline between" style={{ gap: 20 }}>
        <div className="inline" style={{ gap: 16 }}>
          <Avatar person={member} size={64} />
          <div className="stack" style={{ '--gap': '4px' }}>
            <div className="inline" style={{ gap: 10 }}>
              <h1 style={{ font: '600 28px var(--display)' }}>{member.name}</h1>
              <StatusPill status={member.status} pausedAll={state.pausedAll} />
            </div>
            <span className="muted">{member.role} · {d.supports}</span>
          </div>
        </div>
        <div className="inline" style={{ gap: 12 }}>
          {ROLE_PAGE[member.roleId] && <Link to={ROLE_PAGE[member.roleId][0]} className="btn btn-primary">Open {ROLE_PAGE[member.roleId][1]}</Link>}
          <Link to="chat" className="btn">Message {member.name}</Link>
          <Link to="roles" param={member.id} className="btn">Duties &amp; settings</Link>
        </div>
      </header>

      <Tabs label={`${member.name}'s workspace`} value={tab} onChange={setTab}
        tabs={['Overview',
          ...roleTabs.map((t) => { const n = t.count?.(state); return n ? { label: t.label, count: n } : t.label; }),
          'Calendar', { label: d.sheetName, count: d.sheetRows.length },
          member.roleId === 'social' ? 'Analytics' : { label: 'Sheets & files', count: d.files.length }, 'Activity']} />

      {roleTab && <EmbeddedContext.Provider value>{roleTab.render(route)}</EmbeddedContext.Provider>}

      {tab === 'Overview' && (
        <div className="row">
          <div className="col" style={{ flex: '2 1 520px' }}>
            <section aria-labelledby="now-h" className="card stack" style={{ padding: 24, border: '2px solid var(--accent)', '--gap': '16px' }}>
              <h2 id="now-h" className="label-caps inline" style={{ color: 'var(--accent-ink)' }}><span className="dot" style={{ width: 8, height: 8 }} />Working on now</h2>
              <p style={{ font: '600 22px var(--display)', lineHeight: 1.35 }}>{nowLine(member, state.tasks, state.pausedAll)}</p>
              {active && (
                <div className="stack" style={{ '--gap': '8px' }}>
                  <div className="inline between small"><span className="ink2">Progress</span><strong>{active.progress || 0}%</strong></div>
                  <Progress value={active.progress || 0} label="Task progress" />
                </div>
              )}
              <div className="inline" style={{ gap: 10 }}>
                <button type="button" className="btn btn-sm">Watch live</button>
                <button type="button" className="btn btn-sm">Pause this task</button>
              </div>
            </section>
            <section aria-labelledby="next-h" className="card" style={{ overflow: 'hidden' }}>
              <div className="card-head"><h2 id="next-h" className="h2">Up next</h2><Link to="tasks" query={{ member: member.id }} className="btn btn-sm btn-dashed">+ Give {member.name} a task</Link></div>
              {queued.length === 0 && <div className="card-row muted">Nothing queued.</div>}
              {queued.map((q, i) => (
                <div key={q.id} className="card-row">
                  <span className="small muted" style={{ flex: '0 0 24px', fontWeight: 700 }}>{i + 1}</span>
                  <span className="grow" style={{ flex: '1 1 240px' }}>{q.title}</span>
                  <span className={`pill tone-${SOURCE_TONE[q.source] || 'gray'}`}>{SOURCE_LABEL[q.source] || 'Task'}</span>
                </div>
              ))}
              {queued.length > 0 && <Link to="tasks" className="card-row small" style={{ fontWeight: 600, textDecoration: 'none' }}>Reorder or reassign in the task queue →</Link>}
            </section>
          </div>
          <section aria-labelledby="wk-h" className="card card-pad stack" style={{ flex: '1 1 300px', '--gap': '14px' }}>
            <h2 id="wk-h" className="h2">This week</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
              {d.week.map(([n, l]) => (
                <div key={l} className="soft-box stack" style={{ '--gap': '2px' }}><span style={{ font: '600 26px var(--display)' }}>{n}</span><span className="tiny muted">{l}</span></div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === 'Calendar' && (
        <section aria-label={`${member.name}'s calendar`} className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head"><h2 className="h2">Nov 9 – 13</h2><button type="button" className="btn btn-sm btn-primary">+ New event</button></div>
          <div className="table-wrap">
            <div style={{ minWidth: 820, display: 'grid', gridTemplateColumns: '64px repeat(5, minmax(0,1fr))' }}>
              <div style={{ borderBottom: '1px solid var(--border)' }} />
              {DAYS.map(([dow, num], i) => (
                <div key={dow} style={{ padding: '10px 12px', borderBottom: '1px solid var(--border)', borderLeft: '1px solid var(--border-soft)', background: i === 0 ? 'var(--accent-soft)' : undefined }}>
                  <span className="tiny muted" style={{ fontWeight: 600 }}>{dow} </span><span style={{ font: '600 18px var(--display)' }}>{num}</span>
                </div>
              ))}
              <div style={{ position: 'relative', height: 10 * HOUR }}>
                {Array.from({ length: 10 }, (_, h) => <span key={h} className="tiny muted" style={{ position: 'absolute', right: 8, top: h * HOUR + 2 }}>{fmtHour(h + 8)}</span>)}
              </div>
              {DAYS.map(([dow], i) => (
                <div key={dow} className="calendar-col" style={{ height: 10 * HOUR, borderLeft: '1px solid var(--border-soft)', '--hour': HOUR + 'px' }}>
                  {d.calendar.filter((e) => e.day === i).map((e, j) => {
                    const [bg, ink] = KIND[e.kind] || KIND.out;
                    return (
                      <div key={j} className="cal-event" style={{ top: (e.start - 8) * HOUR, height: (e.end - e.start) * HOUR - 2, background: bg, borderLeft: `4px solid ${ink}` }}>
                        <span style={{ fontWeight: 600, color: ink }}>{fmtHour(e.start)}</span><span>{e.title}</span>
                      </div>
                    );
                  })}
                  {i === 0 && <div className="now-line" style={{ top: (14.75 - 8) * HOUR }} aria-label="Now" />}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === d.sheetName && (
        <section aria-label={d.sheetName} className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head">
            <div className="inline"><Icon name="sheets" color="var(--accent)" /><h2 className="h2">{d.sheetName}</h2><span className="tiny muted">Updated by {member.name} 1 min ago</span></div>
            <div className="inline">
              {d.sheetColumns.includes('Stage') && <Chips small label="Filter by stage" options={['All', 'New', 'Contacted', 'Replied', 'Meeting booked']} value={stage} onChange={setStage} />}
              <button type="button" className="btn btn-sm">Export</button>
              <button type="button" className="btn btn-sm btn-primary">+ Add row</button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="sheet" style={{ minWidth: 900 }}>
              <thead>
                <tr><th className="rownum" />{d.sheetColumns.map((_, i) => <th key={i} style={{ textAlign: 'center', color: 'var(--muted)', fontWeight: 500 }}>{String.fromCharCode(65 + i)}</th>)}</tr>
                <tr><th className="rownum">1</th>{d.sheetColumns.map((c) => <th key={c} style={{ background: 'var(--surface)' }}>{c}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <th scope="row" className="rownum">{i + 2}</th>
                    {r.map((cell, j) => (
                      <td key={j}>{d.sheetColumns[j] === 'Stage' ? <span className={`pill tone-${STAGE[cell] || 'gray'}`}>{cell}</span> : cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'Analytics' && <Analytics />}

      {tab === 'Sheets & files' && (
        <div className="grid-auto" style={{ '--min': '260px', gap: 16 }}>
          {d.files.map((f) => (
            <button key={f.name} type="button" className="card stack" style={{ padding: 18, textAlign: 'left', cursor: 'pointer', '--gap': '12px' }}
              onClick={() => f.name === d.sheetName && setTab(d.sheetName)}>
              <span aria-hidden="true" className={`avatar ${f.type === 'XLS' ? 'tone-accent' : 'tone-blue'}`} style={{ width: 40, height: 40, fontSize: 12, fontFamily: 'var(--font)' }}>{f.type}</span>
              <span className="h3">{f.name}</span>
              <span className="small muted" style={{ lineHeight: 1.45 }}>{f.desc}</span>
              <span className="tiny muted">{f.updated}</span>
            </button>
          ))}
        </div>
      )}

      {tab === 'Activity' && (
        <section aria-label="Activity" className="card card-pad stack" style={{ '--gap': '4px' }}>
          {d.activity.length === 0 && <span className="muted">No activity yet today.</span>}
          {d.activity.map((e, i) => (
            <div key={i} className="inline" style={{ gap: 16, padding: '12px 0', borderBottom: '1px solid var(--border-soft)', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <span className="small muted" style={{ flex: '0 0 72px' }}>{e.time}</span>
              <div className="stack" style={{ '--gap': '2px' }}><span>{e.what}</span><span className="tiny muted">{e.where}</span></div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
