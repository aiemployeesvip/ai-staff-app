// What each AI employee is allowed to do on each signed-in account.
// The Sign-ins page shows these as checkboxes (one row per login); this module is
// the single source of truth that both that page and the action code read from.
import { SITES } from './sites.js';

// A site's category -> the action word shown as a checkbox.
export const CAPABILITY = {
  'Social media': 'Posting', 'Messaging': 'Messages', 'Email': 'Email', 'Advertising': 'Ads', 'Marketplaces': 'Listings',
  'Phone, texting & booking': 'Calls & texts', 'Website & online store': 'Website', 'Your website': 'Website',
  'Research': 'Research', 'Shopping': 'Shopping', 'Groceries': 'Groceries', 'Coupons & deals': 'Coupons',
  'Travel': 'Travel booking', 'Food & dining': 'Food orders', 'Accounting & taxes': 'Accounting',
  'Team & projects': 'Team chat', 'Sales & CRM': 'Sales & CRM', 'Hiring': 'Hiring', 'Investing': 'Investing',
  'Crypto': 'Crypto', 'Sports betting': 'Betting', 'Video & images': 'Media', 'Local services': 'Local services',
  'Business formation': 'Filings', 'Secretary of State': 'Filings', 'State revenue': 'Tax registration',
  'Grants & loans': 'Grants & loans', 'Funding & investors': 'Investor outreach',
};

// A friendly name for a shared login (one sign-in covers several tabs).
export const LOGIN_NAME = {
  google: 'Google', facebook: 'Facebook', instagram: 'Instagram', x: 'X', tiktok: 'TikTok', linkedin: 'LinkedIn',
  amazon: 'Amazon', uber: 'Uber', intuit: 'Intuit (QuickBooks & TurboTax)', microsoft: 'Microsoft', zoho: 'Zoho',
};

const infoById = Object.fromEntries(SITES.map((s) => [s.id, s]));
export const loginFor = (siteId) => { const s = infoById[siteId]; return s ? (s.profile || s.id) : siteId; };
export const capFor = (siteId) => CAPABILITY[infoById[siteId]?.group] || infoById[siteId]?.group || 'Use this site';
export const loginLabel = (login) => LOGIN_NAME[login] || login;

// Capability preferences (which actions you allow per account), saved on this computer.
const CAPS_KEY = 'signin-caps';
export const loadCaps = () => { try { return JSON.parse(localStorage.getItem(CAPS_KEY)) || {}; } catch { return {}; } };
export const saveCaps = (c) => { try { localStorage.setItem(CAPS_KEY, JSON.stringify(c)); } catch { /* ignore */ } };

/** Is the AI allowed to do `capability` on `login`? Unchecked = off; absent = allowed by default. */
export const isAllowed = (login, capability) => loadCaps()[`${login}:${capability}`] !== false;

// The browser agent uses its own site ids; map each to the Sign-ins account + action it needs.
export const AGENT_CAP = {
  ebay: ['ebay', 'Listings'], fbmarketplace: ['facebook', 'Listings'], amazonseller: ['amazon', 'Listings'],
  etsy: ['etsy', 'Listings'], walmartseller: ['walmartseller', 'Listings'], offerup: ['offerup', 'Listings'],
  mercari: ['mercari', 'Listings'], poshmark: ['poshmark', 'Listings'], craigslist: ['craigslist', 'Posting'],
  indeed: ['indeed', 'Hiring'], fbgroups: ['facebook', 'Posting'], tiktok: ['tiktok', 'Posting'],
  linkedin: ['linkedin', 'Posting'], gbp: ['google', 'Posting'], yelp: ['yelp', 'Posting'],
  glassdoor: ['glassdoor', 'Posting'],
};

/** If the agent's action on this browser-agent site is turned off, returns { login, capability, name }; else null. */
export const agentBlockedBy = (browserSiteId) => {
  const m = AGENT_CAP[browserSiteId];
  if (!m) return null;
  const [login, capability] = m;
  return isAllowed(login, capability) ? null : { login, capability, name: loginLabel(login) };
};
