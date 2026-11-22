// Sample data so every screen works before the backend is connected.
// When you connect a real backend, src/api/client.js stops using this file.

import { MORE_DETAILS } from './memberDetails.js';

export const TONES = {
  teal: { bg: '#E3F1EE', ink: '#0A5246', dot: '#0E6B5C' },
  blue: { bg: '#EAF0FB', ink: '#234A8A', dot: '#2F5FA8' },
  purple: { bg: '#F3ECFA', ink: '#5B2E8C', dot: '#7A4DB0' },
  amber: { bg: '#FDF1E4', ink: '#8A4105', dot: '#B45309' },
  gray: { bg: '#EDEBE6', ink: '#4A4E57', dot: '#6B7079' },
  pink: { bg: '#FBEAF0', ink: '#8C2350', dot: '#B03A6A' },
  dark: { bg: '#16181D', ink: '#FFFFFF', dot: '#16181D' },
};

// ---- Role catalog (what you can hire) ----
export const ROLE_CATALOG = [
  { id: 'manager', initial: 'M', name: 'AI Business Manager', group: 'Management', tone: 'dark',
    blurb: 'Your one point of contact. Tell Morgan what you need in plain words, and Morgan hands each part to the right AI employee and schedules it.',
    duties: ['Takes your requests and passes each part to the right AI employee', 'Schedules the work and follows up until it’s done', 'Gives you one update on what everyone is doing', 'Sets up new AI employees when you describe a new role'],
    apps: ['Your AI team', 'Google Calendar', 'Slack', 'Microsoft Teams', 'Notion', 'Asana'] },
  { id: 'receptionist', initial: 'R', name: 'Customer Service Receptionist', group: 'Front office', tone: 'teal',
    blurb: 'Answers every call, chat, text and email, day or night, solves common customer problems, and hands the hard ones to a person.',
    duties: ['Answers calls, website chat, texts and the email inbox 24/7', 'Books, moves and cancels appointments', 'Handles orders, returns and account questions', 'Takes messages and hands hard problems to a person with the full story'],
    apps: ['Phone line', 'Email', 'Calendar', 'Website chat', 'Helpdesk', 'Order system'] },
  { id: 'website', initial: 'W', name: 'Website Manager', group: 'Marketing', tone: 'purple',
    blurb: 'Keeps your website and online store up to date, and keeps an eye on orders and payments. Big changes and price changes wait for your OK.',
    duties: ['Updates pages, hours, menus and products on your website', 'Watches online store orders and payments (Shopify, Square, Stripe)', 'Finds broken links and forms, and checks the site loads fast', 'Reports weekly on visits, orders and what changed'],
    apps: ['Shopify', 'Square', 'Stripe', 'Wix', 'Squarespace', 'WordPress', 'Webflow'] },
  { id: 'sales', initial: 'S', name: 'Sales Executive', group: 'Sales', tone: 'blue',
    blurb: 'Finds and warms up new leads, keeps the pipeline moving, and looks after clients so they renew.',
    duties: ['Builds prospect lists and sends personal outreach and follow-ups', 'Qualifies leads and books meetings for your sales team', 'Lists products on marketplaces (eBay, Craigslist, Facebook Marketplace, Amazon, Etsy…) and answers buyers', 'Flags stalled deals and drafts proposals and quotes', 'Sends renewal reminders and checks in with clients'],
    apps: ['CRM', 'Email', 'Calendar', 'Lead database', 'eBay', 'Craigslist', 'Facebook Marketplace', 'Amazon', 'Etsy'] },
  { id: 'social', initial: 'M', name: 'Social Media Manager', group: 'Marketing', tone: 'pink',
    blurb: 'Posts for your company on your social accounts, keeps the conversation going, and handles every chat inbox in one place. Organic only, no ad spend.',
    duties: ['Plans a content calendar and writes posts in your brand voice', 'Publishes on schedule, with photos you approve', 'Replies to comments and DMs, flags complaints to you', 'Watches WhatsApp, Messenger, Instagram DMs, Telegram and Discord, and drafts replies for your OK', 'Keeps one contact list across every chat app and sets up business phone numbers (Telnyx)', 'Sends newsletters and review-request emails', 'Reports weekly on reach and engagement'],
    apps: ['Instagram', 'Facebook', 'LinkedIn', 'TikTok', 'YouTube', 'Google Business Profile', 'WhatsApp', 'Messenger', 'Telegram', 'Discord', 'Telnyx', 'Email marketing'] },
  { id: 'ads', initial: 'G', name: 'Paid Ads Manager', group: 'Marketing', tone: 'pink',
    blurb: 'Runs your paid advertising and moves budget to what works. Never spends over your limit.',
    duties: ['Builds Google search and Meta ad campaigns', 'Writes and tests ad copy', 'Adjusts bids and budget within your cap', 'Reports cost per lead and return on ad spend'],
    apps: ['Google Ads', 'Meta Ads', 'Analytics', 'CRM'] },
  { id: 'accountant', initial: 'A', name: 'Accountant', group: 'Back office', tone: 'amber',
    blurb: 'Keeps the books, sends invoices, chases payments and gets your taxes ready. Never moves money on its own.',
    duties: ['Creates and sends invoices, and chases overdue payments politely', 'Categorizes expenses and matches bank transactions', 'Prepares monthly reports and tax paperwork for your review'],
    apps: ['QuickBooks', 'TurboTax', 'Zoho Books', 'Xero'] },
  { id: 'investments', initial: 'I', name: 'Investment Manager', group: 'Back office', tone: 'teal',
    blurb: 'Watches your business’s investment accounts and the markets, and brings you ideas with the reasons. Never buys, sells or moves money: you make every trade.',
    duties: ['Tracks your portfolio and accounts every day', 'Alerts you to big price moves and news about what you hold', 'Researches ideas and explains the risks, for you to decide', 'Writes a monthly performance report'],
    apps: ['MetaTrader', 'TradingView', 'Brokerage accounts'] },
  { id: 'betting', initial: 'B', name: 'Betting Manager', group: 'Back office', tone: 'amber',
    blurb: 'Watches the lines on your sportsbooks and pick’em apps, compares prices and tracks your bets and budget. Never places a bet or moves money: you make every bet.',
    duties: ['Pulls current lines and compares them across sportsbooks', 'Tracks your open bets, results and profit or loss', 'Keeps you inside the weekly budget you set', 'Explains a matchup and the risks when you ask'],
    apps: ['FanDuel', 'DraftKings', 'BetMGM', 'PrizePicks', 'Caesars', 'Fanatics'] },
  { id: 'video', initial: 'V', name: 'Multimedia Creator', group: 'Marketing', tone: 'purple',
    blurb: 'Turns your photos, clips and ideas into videos, avatar videos, graphics, edited images and voiceovers, using the AI tools you sign in to or your own GPU.',
    duties: ['Takes your photos, clips and a description, and plans the video', 'Writes scripts, shot lists and prompts for AI video tools', 'Makes avatar videos, promos and short clips for you to approve', 'Edits images: crop, resize for each platform, touch up and restyle'],
    apps: ['HeyGen', 'OpenArt', 'Runway', 'CapCut', 'Canva', 'ElevenLabs'] },
  { id: 'research', initial: 'R', name: 'Researcher', group: 'Back office', tone: 'blue',
    blurb: 'Digs into papers, code, data and the web to answer your questions, and always shows the sources and links so you can check them.',
    duties: ['Searches research papers, preprints, code and reference sites', 'Writes clear answers with numbered sources and links', 'Compares studies and points out what the evidence does and doesn’t show', 'Keeps a reading list and summaries for you'],
    apps: ['Google Scholar', 'arXiv', 'GitHub', 'Semantic Scholar', 'PubMed', 'Wikipedia'] },
  { id: 'shopping', initial: 'S', name: 'Shopping Manager', group: 'Back office', tone: 'pink',
    blurb: 'Finds what your business needs, compares prices across stores and suppliers, and brings you the best options with links. Never checks out without your OK.',
    duties: ['Compares products and prices across stores and suppliers', 'Sends you options with the price, store and a link to each product page', 'Tracks prices and reorders supplies once you approve', 'Finds wholesale suppliers for bulk orders'],
    apps: ['Amazon', 'Alibaba', 'Walmart', 'Costco', 'Best Buy', 'Home Depot'] },
  { id: 'travel', initial: 'T', name: 'Travel Agent', group: 'People', tone: 'teal',
    blurb: 'Plans and books business trips, routes and event tickets: compares flights, hotels and stays, and builds the itinerary. Nothing is booked or paid without your OK.',
    duties: ['Compares flights, hotels, rentals and cars for each trip', 'Builds the itinerary, with directions and travel times', 'Finds concert, game and event tickets', 'Books once you approve, and watches for delays and changes'],
    apps: ['Google Flights', 'Expedia', 'KAYAK', 'Booking.com', 'Airbnb', 'Ticketmaster', 'Google Maps'] },
  { id: 'food', initial: 'F', name: 'Food Concierge', group: 'People', tone: 'amber',
    blurb: 'Feeds your team and your guests: asks everyone what they want, orders team meals and catering, books restaurant tables and finds deals. Orders follow your budget.',
    duties: ['Asks your team what they want for lunch, including allergies and diets', 'Orders team meals and catering on the days you set', 'Books tables for client dinners and team events', 'Finds deals, including surplus food on Too Good To Go'],
    apps: ['Uber Eats', 'DoorDash', 'Grubhub', 'ezCater', 'OpenTable', 'Resy', 'Yelp', 'Too Good To Go'] },
  { id: 'groceries', initial: 'G', name: 'Groceries Manager', group: 'People', tone: 'teal',
    blurb: 'Keeps the grocery list, finds sale prices and coupons across your stores, and plans what to buy for meals and the office. Never checks out without your OK.',
    duties: ['Keeps one grocery list everyone can add to, sorted by aisle', 'Checks sale prices and coupons before you shop', 'Plans meals and turns them into a list', 'Orders pickup or delivery once you approve'],
    apps: ['Walmart', 'Kroger', 'Costco', 'Trader Joe’s', 'Safeway', 'Instacart', 'Ibotta', 'Coupons.com'] },
  { id: 'crypto', initial: 'C', name: 'Crypto Manager', group: 'Back office', tone: 'purple',
    blurb: 'Watches your business’s crypto accounts and wallets and the crypto markets, and explains the risks. Never buys, sells, sends or withdraws: you make every move.',
    duties: ['Tracks balances across your exchanges and wallets every day', 'Alerts you to big price moves and news about coins you hold', 'Checks transactions and wallet addresses on block explorers', 'Keeps records for taxes (cost basis, gains and losses) for your accountant'],
    apps: ['Coinbase', 'Kraken', 'Gemini', 'CoinMarketCap', 'Etherscan', 'MetaMask'] },
  { id: 'services', initial: 'S', name: 'Services Manager', group: 'People', tone: 'gray',
    blurb: 'Finds the right person for any job (plumber, electrician, cleaner, movers, a freelancer), checks reviews, gets quotes and books them once you say yes.',
    duties: ['Finds local pros for any job: plumber, electrician, handyman, cleaner, movers, painter, landscaper', 'Checks reviews, licenses and complaints before you hire', 'Collects and compares quotes for you', 'Books the pro you pick and follows up until the job is done'],
    apps: ['Angi', 'Thumbtack', 'Yelp', 'Google Maps', 'Nextdoor', 'Taskrabbit', 'Bark', 'Houzz'] },
  { id: 'formation', initial: 'F', name: 'Business Formation Manager', group: 'Back office', tone: 'teal',
    blurb: 'Sets up and keeps your business entities in good standing: LLC or corporation filings, EIN, trademarks, annual reports, and registering in new states. Nothing is filed or paid without your OK.',
    duties: ['Forms LLCs and corporations with the right Secretary of State', 'Gets your EIN and registers with state revenue departments', 'Files annual reports and keeps you in good standing', 'Files trademarks (USPTO) and sets up Experian and D&B business credit'],
    apps: ['Secretary of State (all 50)', 'IRS', 'USPTO', 'State revenue depts', 'Experian Business', 'Dun & Bradstreet'] },
  { id: 'grants', initial: 'G', name: 'Grants & Loans Manager', group: 'Back office', tone: 'amber',
    blurb: 'Finds grants and loans your business can actually get, checks if you qualify, and helps you apply. Never signs or submits without your OK.',
    duties: ['Searches federal, state and local grants and loan programs', 'Checks eligibility and deadlines before you spend time applying', 'Matches you with SBA lenders and CDFIs', 'Helps prepare and track applications'],
    apps: ['Grants.gov', 'SBA Lender Match', 'CDFI Fund', 'SBIR / Seed Fund', 'SAM.gov', 'SCORE'] },
  { id: 'funding', initial: 'V', name: 'Funding & Investor Relations Manager', group: 'Back office', tone: 'purple',
    blurb: 'Finds investors, runs your raise, and keeps investors updated. Builds target lists, tracks the pipeline and crowdfunding campaigns. Never commits or signs without your OK.',
    duties: ['Builds investor target lists (VCs, angels) and finds warm intros', 'Runs the raise pipeline and keeps the data room and deck ready', 'Manages equity crowdfunding campaigns', 'Sends investor updates and tracks commitments'],
    apps: ['OpenVC', 'Crunchbase', 'AngelList', 'Gust', 'Wefunder', 'Republic', 'StartEngine', 'Carta'] },
  { id: 'hr', initial: 'H', name: 'HR & Recruiting Coordinator', group: 'People', tone: 'gray',
    blurb: 'Handles the busywork of hiring and onboarding so you can focus on people.',
    duties: ['Screens resumes against the job', 'Schedules interviews and sends updates', 'Runs new-hire onboarding checklists'],
    apps: ['Applicant tracking', 'Calendar', 'HR system'] },
];

// ---- Your team (hired AI employees + human staff shown alongside) ----
export const TEAM = [
  { id: 'morgan', name: 'Morgan', roleId: 'manager', role: 'AI Business Manager', initial: 'M', tone: 'dark', status: 'working',
    today: '6 requests passed on · 1 new role set up', hours: 9 },
  { id: 'ava', name: 'Ava', roleId: 'receptionist', role: 'Customer Service Receptionist', initial: 'R', tone: 'teal', status: 'working',
    now: 'On a call, booking a new client consult', today: '38 calls answered · 12 appointments booked', hours: 32 },
  { id: 'theo', name: 'Theo', roleId: 'sales', role: 'Sales Executive', initial: 'S', tone: 'blue', status: 'working',
    now: 'Webinar lead follow-ups (11 of 18 sent)', progress: 61, today: '64 emails sent · 5 meetings booked', hours: 27 },
  { id: 'mira', name: 'Mira', roleId: 'website', role: 'Website Manager', initial: 'W', tone: 'purple', status: 'working',
    today: '14 store orders checked · holiday hours drafted', hours: 21 },
  { id: 'noor', name: 'Noor', roleId: 'accountant', role: 'Accountant', initial: 'A', tone: 'amber', status: 'off',
    now: 'Next: month-end expense report, tomorrow 8 AM', today: '9 invoices sent · 2 payment reminders', hours: 14 },
  { id: 'zoe', name: 'Zoe', roleId: 'social', role: 'Social Media Manager', initial: 'M', tone: 'pink', status: 'working',
    today: '1 post waiting for your OK · 6 comments answered', hours: 11 },
  { id: 'max', name: 'Max', roleId: 'ads', role: 'Paid Ads Manager', initial: 'G', tone: 'pink', status: 'working',
    today: '$41 spent yesterday · 2 leads · on track for the cap', hours: 6 },
  { id: 'hana', name: 'Hana', roleId: 'hr', role: 'HR & Recruiting Coordinator', initial: 'H', tone: 'gray', status: 'working',
    today: '1 new applicant screened · 2 waiting for your review', hours: 10 },
  { id: 'quinn', name: 'Quinn', roleId: 'investments', role: 'Investment Manager', initial: 'I', tone: 'teal', status: 'working',
    today: 'Morning market summary sent · 2 price alerts', hours: 7 },
  { id: 'blake', name: 'Blake', roleId: 'betting', role: 'Betting Manager', initial: 'B', tone: 'amber', status: 'working',
    today: 'Tonight’s lines compared · within this week’s budget', hours: 5 },
  { id: 'remy', name: 'Remy', roleId: 'video', role: 'Multimedia Creator', initial: 'V', tone: 'purple', status: 'working',
    now: 'Planning a 30-second promo from 6 photos', progress: 35, today: '1 promo planned · 4 images resized', hours: 8 },
  { id: 'elliot', name: 'Elliot', roleId: 'research', role: 'Researcher', initial: 'R', tone: 'blue', status: 'working',
    today: '1 research brief sent · 14 sources checked', hours: 9 },
  { id: 'sloane', name: 'Sloane', roleId: 'shopping', role: 'Shopping Manager', initial: 'S', tone: 'pink', status: 'working',
    today: 'Compared 3 printers · supply prices checked', hours: 6 },
  { id: 'kai', name: 'Kai', roleId: 'travel', role: 'Travel Agent', initial: 'T', tone: 'teal', status: 'working',
    today: 'Denver trip: 3 flight options ready for your OK', hours: 7 },
  { id: 'rosa', name: 'Rosa', roleId: 'food', role: 'Food Concierge', initial: 'F', tone: 'amber', status: 'working',
    today: 'Lunch orders collected (9 of 12) · Friday table booked', hours: 6 },
  { id: 'maya', name: 'Maya', roleId: 'groceries', role: 'Groceries Manager', initial: 'G', tone: 'teal', status: 'working',
    today: 'Grocery list sorted by aisle · 4 items on sale this week', hours: 5 },
  { id: 'jules', name: 'Jules', roleId: 'crypto', role: 'Crypto Manager', initial: 'C', tone: 'purple', status: 'working',
    today: 'Morning crypto summary sent · 1 price alert', hours: 4 },
  { id: 'owen', name: 'Owen', roleId: 'services', role: 'Services Manager', initial: 'S', tone: 'gray', status: 'working',
    today: '3 plumber quotes collected · 1 waiting for your OK', hours: 6 },
  { id: 'frank', name: 'Frank', roleId: 'formation', role: 'Business Formation Manager', initial: 'F', tone: 'teal', status: 'working',
    today: 'Delaware LLC filed · EIN request ready for your OK', hours: 5 },
  { id: 'grace', name: 'Grace', roleId: 'grants', role: 'Grants & Loans Manager', initial: 'G', tone: 'amber', status: 'working',
    today: '3 grants matched · 1 SBA lender shortlist ready', hours: 6 },
  { id: 'victor', name: 'Victor', roleId: 'funding', role: 'Funding & Investor Relations Manager', initial: 'V', tone: 'purple', status: 'working',
    today: '12 investors added to the list · 2 intros requested', hours: 7 },
];

export const HUMANS = [
  { id: 'jordan', name: 'Jordan', role: 'Human · Sales lead', initial: 'J', tone: 'dark' },
];

// ---- Duties per role (used on the Role setup page) ----
export const DUTIES = {
  ava: [
    { id: 'calls', name: 'Answer calls, chat and texts', desc: 'Greets people and finds out what they need', on: true, ask: false },
    { id: 'book', name: 'Book and reschedule appointments', desc: 'Uses your calendar and booking rules', on: true, ask: false },
    { id: 'faq', name: 'Answer common questions', desc: 'Hours, location, pricing and services', on: true, ask: false },
    { id: 'msg', name: 'Take messages', desc: 'Sends them to the right person by email or text', on: true, ask: false },
    { id: 'screen', name: 'Screen spam and sales calls', desc: 'Politely declines and logs them', on: true, ask: false },
    { id: 'vip', name: 'Book outside normal hours', desc: 'For VIP clients only', on: true, ask: true },
  ],
};

export const DUTY_IDEAS = [
  { name: 'Confirm appointments the day before', steps: 'Text each client the afternoon before their visit to confirm. If they need to reschedule, offer the next two open times.', when: 'schedule' },
  { name: 'Ask for a review after a visit', steps: 'The day after an appointment, send a short thank-you text with a link to leave a review.', when: 'event' },
  { name: 'Send intake forms to new clients', steps: 'When a new client books for the first time, email them the intake form and remind them once if it is not done 24 hours before.', when: 'event' },
  { name: 'Call back missed calls', steps: 'If a call is missed or drops, text the caller within 5 minutes and offer to call back or book a time.', when: 'event' },
];

// ---- Approvals ----
export const APPROVALS = [
  { id: 'quote', memberId: 'theo', time: '2:12 PM', kind: 'Send a quote', title: 'Send quote to a new lead for 20 seats',
    why: 'Quotes over [YOUR LIMIT] need your approval. This lead asked for pricing on a call booked yesterday.',
    draft: 'Hi [Lead name],\n\nThanks for the great call yesterday. As promised, here is the quote for 20 seats on the annual plan: [PRICE].\n\nHappy to walk through it on a quick call this week.\n\nBest,\nTheo' },
  { id: 'invoice', memberId: 'noor', time: '1:30 PM', kind: 'Payment reminder', title: 'Final notice on an invoice 45 days overdue',
    why: 'Final notices go to you first. Two earlier reminders were sent with no reply.',
    draft: 'Hello [Client name],\n\nThis is a final reminder that invoice [NUMBER] for [AMOUNT] is now 45 days past due.\n\nPlease let us know if anything is holding up payment.\n\nThank you,\nNoor, [Business name] billing' },
  { id: 'vip', memberId: 'ava', time: '12:55 PM', kind: 'Book after hours', title: 'Book a VIP client outside normal hours',
    why: 'You asked to approve after-hours bookings. The client asked for Saturday at 8 AM.',
    draft: 'Booking: [Client name]\nSaturday, 8:00 AM – 9:00 AM\nWith: [Staff member]\n\nConfirmation text goes to the client once approved.' },
  { id: 'refund', memberId: 'ava', time: '11:32 AM', kind: 'Refund', title: 'Refund a customer for a damaged order',
    why: 'All refunds need your OK. The customer sent photos of the damage.',
    draft: 'Hi [Customer name],\n\nSorry your order arrived damaged. We have approved a full refund of [AMOUNT], which should reach you in 3–5 business days.\n\nSam, [Business name] support' },
  { id: 'fallpost', memberId: 'zoe', time: '1:40 PM', kind: 'Social post', title: 'Fall special post for Facebook and Instagram',
    why: 'You asked to see every post before it goes out.',
    draft: 'Fall special! 🍂 New patients get a cleaning and exam for [PRICE] this month.\n\nBook online in a minute: [link]\n\n#[City]Dentist #FallSpecial' },
  { id: 'budget', memberId: 'max', time: 'Nov 3', kind: 'Raise ad budget', title: 'Raise the teeth whitening budget from $40 to $55 a day',
    why: 'That’s a 38% raise, above the 20% Max can make on his own. It stays under your $2,000 monthly cap.',
    draft: 'Campaign: Search · Teeth whitening\nDaily budget: $40 → $55\nWhy: lowest cost per lead of all campaigns ($19 vs $31 average) over the last 14 days.\nProjected month: $1,860 of your $2,000 cap.' },
];

// ---- Activity feed ----
export const ACTIVITY = [
  { time: '2:46 PM', memberId: 'ava', what: 'Answered a call and booked a consult for Thursday 10 AM' },
  { time: '2:41 PM', memberId: 'ava', what: 'Drafted 4 email replies for review' },
  { time: '2:33 PM', memberId: 'theo', what: 'Booked a discovery call with a qualified lead' },
  { time: '2:20 PM', memberId: 'ava', what: 'Escalated an upset caller to the office manager' },
  { time: '1:58 PM', memberId: 'noor', what: 'Matched 22 bank transactions' },
];

// ---- Member workspace (Theo has full sample data; others get lighter data) ----
export const MEMBER_DETAIL = {
  theo: {
    supports: 'finds leads, books meetings and keeps Jordan’s pipeline moving',
    queue: [
      { when: '3:30 PM', what: 'Reply to 4 inbound leads from the website form', tag: 'Follow-up', tone: 'warn' },
      { when: '4:30 PM', what: 'Send prep notes to Jordan for the Brightline Dental call', tag: 'Meeting', tone: 'blue' },
      { when: '5:00 PM', what: 'Update the Outreach tracker with today’s numbers', tag: 'Sheets', tone: 'gray' },
      { when: 'Tomorrow', what: 'Build a list of 50 physical therapy offices', tag: 'Outreach', tone: 'accent' },
    ],
    week: [['214', 'Emails sent'], ['31', 'Replies'], ['9', 'Meetings booked'], ['46', 'New contacts']],
    calendar: [
      { day: 0, start: 8.5, end: 10, title: 'Outreach: clinic owners list', kind: 'out' },
      { day: 0, start: 10.5, end: 11, title: 'Discovery call booked for Jordan', kind: 'meet' },
      { day: 0, start: 13, end: 14, title: 'Reply to inbound leads', kind: 'fu' },
      { day: 0, start: 14, end: 16, title: 'Webinar lead follow-ups', kind: 'out' },
      { day: 0, start: 16.5, end: 17, title: 'Discovery call booked for Jordan', kind: 'meet' },
      { day: 1, start: 9, end: 11, title: 'Build list: physical therapy offices', kind: 'out' },
      { day: 1, start: 11, end: 11.5, title: 'Demo booked for Jordan', kind: 'meet' },
      { day: 1, start: 14, end: 15, title: 'Second-touch follow-ups', kind: 'fu' },
      { day: 2, start: 8.5, end: 10.5, title: 'Outreach: dental groups', kind: 'out' },
      { day: 2, start: 13, end: 13.5, title: 'Discovery call booked for Jordan', kind: 'meet' },
      { day: 3, start: 9, end: 10, title: 'Follow up: group pricing question', kind: 'fu' },
      { day: 3, start: 10, end: 12, title: 'Outreach: med spas', kind: 'out' },
      { day: 4, start: 9, end: 10, title: 'Weekly pipeline report', kind: 'fu' },
    ],
    sheetName: 'Contact list',
    sheetColumns: ['Name', 'Company', 'Email', 'Stage', 'Last touch', 'Next step'],
    sheetRows: [
      ['Priya Natarajan', 'Brightline Dental', 'priya@example.com', 'Meeting booked', 'Today 2:31 PM', 'Discovery call Mon 4:30 PM'],
      ['Marcus Bell', 'Northside Physio', 'marcus@example.com', 'Replied', 'Today 2:44 PM', 'Send group pricing Thu'],
      ['Elena Ruiz', 'Clearview Med Spa', 'elena@example.com', 'Contacted', 'Today 2:40 PM', 'Second email Wed'],
      ['David Okafor', 'Summit Family Dental', 'david@example.com', 'Contacted', 'Today 2:36 PM', 'Second email Wed'],
      ['Hannah Cole', 'Riverbend Clinic', 'hannah@example.com', 'Meeting booked', 'Yesterday', 'Demo Tue 11 AM'],
      ['Sam Whitaker', 'Peak Chiropractic', 'sam@example.com', 'New', '—', 'First email tomorrow'],
      ['Lina Park', 'Oak Street Pediatrics', 'lina@example.com', 'Replied', 'Fri', 'Answer contract question'],
      ['Tom Reyes', 'Valley Vision Care', 'tom@example.com', 'Not interested', 'Thu', 'Check back in 6 months'],
    ],
    files: [
      { type: 'XLS', name: 'Contact list', desc: 'Every lead, their stage and Theo’s next step.', updated: 'Updated 1 min ago' },
      { type: 'XLS', name: 'Outreach tracker', desc: 'Emails sent, opens and replies by campaign.', updated: 'Updated 12 min ago' },
      { type: 'XLS', name: 'Weekly pipeline report', desc: 'Meetings booked and handed to Jordan each week.', updated: 'Updated Fri' },
      { type: 'DOC', name: 'Email templates', desc: 'The approved messages Theo personalizes.', updated: 'Edited by you Oct 28' },
      { type: 'DOC', name: 'Call notes', desc: 'Summaries of every discovery call Theo booked.', updated: 'Updated yesterday' },
    ],
    activity: [
      { time: '2:44 PM', what: 'Logged a reply from Marcus Bell asking about group pricing', where: 'Contact list · row 3' },
      { time: '2:40 PM', what: 'Sent webinar follow-up to Elena Ruiz', where: 'Email' },
      { time: '2:31 PM', what: 'Booked a discovery call with Priya Natarajan for Jordan', where: 'Calendar · Mon 4:30 PM' },
      { time: '2:10 PM', what: 'Started: webinar lead follow-ups (18 leads)', where: 'Task' },
      { time: '1:20 PM', what: 'Added 12 new contacts from the webinar sign-up list', where: 'Contact list' },
    ],
  },
  ...MORE_DETAILS,
};

export const SHEET_NAMES = { ava: 'Call log', mira: 'Meeting notes', noor: 'Invoice tracker' };

// ---- Team chat ----
export const CHANNELS = [
  { id: 'handoffs', name: 'handoffs', desc: 'Work passed from one team member to another', members: ['ava', 'theo', 'noor'] },
  { id: 'general', name: 'general', desc: 'Team-wide updates and daily summaries', members: ['ava', 'theo', 'mira', 'noor'], unread: 2 },
  { id: 'sales', name: 'sales', desc: 'Leads, meetings and pipeline', members: ['theo', 'jordan', 'mira'], unread: 1 },
  { id: 'front', name: 'front-office', desc: 'Calls, appointments and visitors', members: ['ava', 'mira'] },
  { id: 'billing', name: 'billing', desc: 'Invoices, payments and refunds', members: ['noor', 'ava'], unread: 3 },
];

export const MESSAGES = {
  handoffs: [
    { from: 'ava', time: '1:42 PM', text: '@Theo a caller from Northside Physio asked about pricing for 3 locations. Not a booking, so it’s yours.',
      card: { kind: 'Handoff · Ava → Theo', title: 'New lead: Marcus Bell, Northside Physio', detail: 'Wants pricing for 3 locations. Prefers email, afternoons.', link: 'Added to Theo’s Contact list · row 3', status: 'Picked up', tone: 'accent' } },
    { from: 'theo', time: '1:44 PM', text: 'Got it @Ava, thanks. Sending him group pricing now and I’ll follow up Thursday.' },
    { from: 'ava', time: '1:58 PM', text: '@Noor a customer says they were charged twice. Confirmed in the order system. Can you check the payment side?',
      card: { kind: 'Handoff · Ava → Noor', title: 'Possible double charge', detail: 'Two identical charges on the same day. Customer is waiting for an email update.', link: 'Ticket #[NUMBER]', status: 'In progress', tone: 'blue' } },
    { from: 'noor', time: '2:03 PM', text: 'Confirmed duplicate. Refunds need the owner’s OK, so it’s in Approvals. @You can you take a look?',
      card: { kind: 'Waiting on owner', title: 'Refund duplicate charge', detail: 'Refund the second charge in full. Ava will tell the customer once approved.', link: 'Approvals inbox', status: 'Needs your OK', tone: 'warn' } },
    { from: 'jordan', time: '2:39 PM', text: 'Thanks team, brief looks good. @Theo, anything on who they use now?' },
  ],
  general: [
    { from: 'mira', time: '8:00 AM', text: 'Good morning! Today: 6 appointments, 3 sales calls for @Jordan, and month-end invoices go out Friday.' },
      ],
  sales: [
    { from: 'theo', time: '9:15 AM', text: '18 new webinar leads. Starting follow-ups at 2 PM. @Jordan prioritize multi-location clinics?' },
    { from: 'jordan', time: '9:20 AM', text: 'Yes, multi-location first. Book them Tue–Thu.' },
  ],
  front: [{ from: 'ava', time: '10:05 AM', text: '@Mira the 2 PM moved to 3 PM at the client’s request. Calendar is updated.' }],
  billing: [{ from: 'noor', time: '9:00 AM', text: '9 invoices went out this morning. 2 are over 30 days past due; reminders scheduled Wednesday.' }],
};

// ---- Audit log ----
export const AUDIT = [
  { id: 'e1', time: '2:46 PM', who: 'Ava', what: 'Answered a call and booked a consult for Thu 10 AM', type: 'Call', by: 'On its own', where: 'Phone line · Calendar',
    lines: [['Caller', 'Hi, I’d like to book a consultation.'], ['Ava (AI)', 'Happy to help. Is this your first visit?'], ['Caller', 'Yes.'], ['Ava (AI)', 'I have Thursday at 10 AM or Friday at 1 PM.']] },
  { id: 'e2', time: '2:12 PM', who: 'Theo', what: 'Requested approval: quote for 20 seats', type: 'Approval', by: 'Waiting on you', where: 'Approvals inbox',
    lines: [['Theo (AI)', 'Quote is over the auto-approve limit, so I sent it to the owner.'], ['System', 'Rule applied: quotes over $[0] need approval.']] },
  { id: 'e3', time: '2:03 PM', who: 'Noor', what: 'Requested approval: refund duplicate charge', type: 'Money', by: 'Waiting on you', where: 'Approvals',
    lines: [['Noor (AI)', 'Confirmed duplicate charge. Refund requires owner approval.']] },
  { id: 'e5', time: '11:02 AM', who: 'Ava', what: 'Escalated an upset caller to Dana (office manager)', type: 'Call', by: 'Guardrail', where: 'Phone line',
    lines: [['Caller', 'I want to talk to a real person.'], ['Ava (AI)', 'Of course. Connecting you with Dana now.']] },
  { id: 'e6', time: '9:00 AM', who: 'Noor', what: 'Sent 9 invoices', type: 'Email', by: 'On its own', where: 'Accounting · Email',
    lines: [['Noor (AI)', '9 invoices created from completed appointments and emailed.']] },
];

// ---- Social media accounts ----
// can: what the AI team is able to do there once connected
// needs: what the business must have before connecting (shown as a hint)
export const SOCIAL_ABILITIES = {
  post: 'Publish posts',
  reply: 'Reply to comments',
  dm: 'Answer messages',
  reviews: 'Reply to reviews',
  insights: 'Read stats',
};

export const SOCIAL_GROUPS = ['Social networks', 'Video', 'Reviews & local', 'Messaging'];

export const SOCIAL_PLATFORMS = [
  { id: 'facebook', name: 'Facebook Page', short: 'FB', group: 'Social networks', tone: 'blue', can: ['post', 'reply', 'dm', 'reviews', 'insights'],
    needs: 'You need to be an admin of the business’s Facebook Page.' },
  { id: 'instagram', name: 'Instagram', short: 'IG', group: 'Social networks', tone: 'pink', can: ['post', 'reply', 'dm', 'insights'],
    needs: 'Needs an Instagram Business or Creator account linked to your Facebook Page.' },
  { id: 'tiktok', name: 'TikTok', short: 'TT', group: 'Video', tone: 'dark', can: ['post', 'reply', 'insights'],
    needs: 'Works with a TikTok Business account.' },
  { id: 'youtube', name: 'YouTube', short: 'YT', group: 'Video', tone: 'danger', can: ['post', 'reply', 'insights'],
    needs: 'Sign in with the Google account that owns the channel.' },
  { id: 'x', name: 'X (Twitter)', short: 'X', group: 'Social networks', tone: 'dark', can: ['post', 'reply', 'dm', 'insights'],
    needs: 'Sign in with the business’s X account.' },
  { id: 'linkedin', name: 'LinkedIn Page', short: 'in', group: 'Social networks', tone: 'blue', can: ['post', 'reply', 'insights'],
    needs: 'You need to be an admin of the company’s LinkedIn Page.' },
  { id: 'reddit', name: 'Reddit', short: 'R', group: 'Social networks', tone: 'warn', can: ['post', 'reply'],
    needs: 'Sign in with the business’s Reddit account.' },
  { id: 'gbp', name: 'Google Business Profile', short: 'G', group: 'Reviews & local', tone: 'accent', can: ['post', 'reviews', 'dm', 'insights'],
    needs: 'Your listing on Google Search and Maps. You need to be an owner or manager.' },
  { id: 'yelp', name: 'Yelp', short: 'Y', group: 'Reviews & local', tone: 'danger', can: ['reviews', 'dm'],
    needs: 'Claim your business on Yelp for Business first.' },
  { id: 'whatsapp', name: 'WhatsApp Business', short: 'WA', group: 'Messaging', tone: 'accent', can: ['dm'],
    needs: 'Needs a WhatsApp Business account and phone number.' },
];

// Already-connected sample account so the page isn't empty.
export const SOCIAL_CONNECTED = {
  facebook: { account: '[Business name]', managedBy: 'zoe', perms: { post: true, reply: true, dm: true, reviews: true, insights: true }, askFirst: true, since: 'Oct 12', method: 'keys' },
};

// ---- Connected apps ----
export const APPS = [
  { id: 'gcal', name: 'Google Calendar', cat: 'Calendar', connected: true, usedBy: 'Ava, Mira, Theo' },
  { id: 'outlookcal', name: 'Outlook Calendar', cat: 'Calendar' },
  { id: 'phone', name: 'Business phone line', cat: 'Phone', connected: true, usedBy: 'Ava' },
  { id: 'gmail', name: 'Gmail / Google Workspace', cat: 'Email' },
  { id: 'outlook', name: 'Outlook / Microsoft 365', cat: 'Email' },
  { id: 'hubspot', name: 'HubSpot', cat: 'CRM' },
  { id: 'salesforce', name: 'Salesforce', cat: 'CRM' },
  { id: 'quickbooks', name: 'QuickBooks', cat: 'Accounting', connected: true, usedBy: 'Noor' },
  { id: 'xero', name: 'Xero', cat: 'Accounting' },
  { id: 'chat', name: 'Website chat', cat: 'Support', connected: true, usedBy: 'Ava' },
  { id: 'zendesk', name: 'Zendesk', cat: 'Support' },
  ...SOCIAL_PLATFORMS.map((p) => ({ id: p.id, name: p.name, cat: 'Social' })),
  { id: 'googleads', name: 'Google Ads', cat: 'Ads' },
  { id: 'metaads', name: 'Meta Ads', cat: 'Ads' },
  { id: 'tiktokads', name: 'TikTok Ads', cat: 'Ads' },
  { id: 'linkedinads', name: 'LinkedIn Ads', cat: 'Ads' },
  { id: 'microsoftads', name: 'Microsoft Advertising', cat: 'Ads' },
  { id: 'mailchimp', name: 'Mailchimp', cat: 'Marketing' },
  ...['Workable', 'BambooHR', 'JazzHR', 'Breezy HR', 'Greenhouse', 'Lever'].map((name) => ({ id: name.toLowerCase().replace(/\s+hr$|\s+/g, ''), name, cat: 'Hiring' })),
];

// ---- Settings ----
export const PEOPLE = [
  { name: 'You', email: 'owner@[business].com', access: 'Owner', locs: 'All', approves: 'Everything', last: 'Now' },
  { name: 'Dana Morales', email: 'dana@[business].com', access: 'Manager', locs: 'Main office', approves: 'Bookings, refunds under limit', last: '12 min ago' },
  { name: 'Jordan Lee', email: 'jordan@[business].com', access: 'Manager', locs: 'All', approves: 'Quotes and proposals', last: '1 hr ago' },
  { name: 'Chris Patel', email: 'chris@[business].com', access: 'Staff', locs: 'North office', approves: 'Nothing (view only)', last: 'Yesterday' },
];

export const GUARDRAILS = [
  { text: 'Never promise a discount or a price not on the price list', scope: 'All roles', on: true },
  { text: 'Never give medical, legal or financial advice', scope: 'All roles', on: true },
  { text: 'Never share one client’s information with another', scope: 'All roles', on: true },
  { text: 'Never move money or make a payment', scope: 'Accountant', on: true },
  { text: 'Never pretend to be human if someone asks', scope: 'All roles', on: true },
  { text: 'Never contact anyone on the Do Not Contact list', scope: 'Sales, Marketing', on: true },
  { text: 'Never talk about competitors by name', scope: 'Sales, Social', on: false },
];

export const LIMITS = [
  { id: 'refund', name: 'Refunds', desc: 'Bigger refunds need your OK', pre: 'Up to $', val: '[0]', post: 'on its own' },
  { id: 'discount', name: 'Discounts', desc: 'Only from your approved list', pre: 'Up to', val: '10', post: '%' },
  { id: 'quote', name: 'Quotes and proposals', desc: 'Larger deals go to Jordan or you', pre: 'Up to $', val: '[0]', post: 'on its own' },
  { id: 'outreach', name: 'Outreach emails', desc: 'Protects your email reputation', pre: 'Max', val: '200', post: 'per day' },
  { id: 'adspend', name: 'Ad spend', desc: 'Raising a budget always needs your OK', pre: 'Up to $', val: '[0]', post: 'per month' },
  { id: 'social', name: 'Social posts without review', desc: 'Posts that go out before you see them', pre: 'Max', val: '0', post: 'per week' },
];

export const LOCATIONS = [
  { id: 'main', name: 'Main office', addr: '[Address]', phone: '(555) 000-0001', hours: 'Mon–Fri 8–5', team: 'Ava, Theo, Mira, Noor' },
  { id: 'north', name: 'North office', addr: '[Address]', phone: '(555) 000-0002', hours: 'Mon–Thu 9–6', team: 'Ava (shared), Noor (shared)' },
];

// ---- Reports ----
export const DAILY_TASKS = [
  ['Oct 27', 168], ['Oct 28', 182], ['Oct 29', 175], ['Oct 30', 190], ['Oct 31', 154], ['Nov 1', 62], ['Nov 2', 48],
  ['Nov 3', 201], ['Nov 4', 214], ['Nov 5', 198], ['Nov 6', 222], ['Nov 7', 186], ['Nov 8', 71], ['Nov 9', 186],
];

export const REVIEWS = [
  { memberId: 'morgan', tasks: '318', auto: '96%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'ava', tasks: '1,204', auto: '94%', mistakes: 1, rating: 5, trend: 'Improving' },
  { memberId: 'theo', tasks: '862', auto: '88%', mistakes: 2, rating: 4, trend: 'Improving' },
  { memberId: 'mira', tasks: '640', auto: '91%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'noor', tasks: '318', auto: '76%', mistakes: 0, rating: 4, trend: 'Steady' },
  { memberId: 'zoe', tasks: '188', auto: '64%', mistakes: 1, rating: 4, trend: 'Improving' },
  { memberId: 'max', tasks: '57', auto: '79%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'hana', tasks: '61', auto: '58%', mistakes: 0, rating: 4, trend: 'Steady' },
  { memberId: 'quinn', tasks: '44', auto: '90%', mistakes: 0, rating: 4, trend: 'Steady' },
  { memberId: 'blake', tasks: '31', auto: '92%', mistakes: 0, rating: 4, trend: 'Steady' },
  { memberId: 'remy', tasks: '26', auto: '61%', mistakes: 0, rating: 4, trend: 'Improving' },
  { memberId: 'elliot', tasks: '38', auto: '84%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'jules', tasks: '19', auto: '93%', mistakes: 0, rating: 4, trend: 'Steady' },
  { memberId: 'owen', tasks: '28', auto: '70%', mistakes: 0, rating: 5, trend: 'Improving' },
  { memberId: 'frank', tasks: '17', auto: '74%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'grace', tasks: '24', auto: '71%', mistakes: 0, rating: 4, trend: 'Improving' },
  { memberId: 'victor', tasks: '33', auto: '66%', mistakes: 0, rating: 4, trend: 'Improving' },
  { memberId: 'maya', tasks: '41', auto: '90%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'kai', tasks: '22', auto: '72%', mistakes: 0, rating: 5, trend: 'Steady' },
  { memberId: 'rosa', tasks: '64', auto: '86%', mistakes: 0, rating: 5, trend: 'Improving' },
  { memberId: 'sloane', tasks: '47', auto: '88%', mistakes: 0, rating: 4, trend: 'Steady' },
];

export const MISTAKES = [
  { who: 'Ava', when: 'Nov 6', by: 'you', what: 'Offered a refund before checking the return window', fix: 'Refunds outside 30 days now go to Approvals.' },
  { who: 'Theo', when: 'Nov 4', by: 'Jordan', what: 'Emailed a contact from the Do Not Contact sheet', fix: 'Lists are checked against Do Not Contact before every send.' },
  { who: 'Ava', when: 'Nov 2', by: 'Dana', what: 'Booked a 30-minute slot for a 60-minute service', fix: 'Ava now reads service length from the price list.' },
];

// ---- Team workspace (combined day calendar) ----
export const TEAM_DAY = {
  morgan: [[8, 8.5, 'Morning team check-in'], [12, 12.5, 'Midday status for you'], [16.5, 17, 'End-of-day summary']],
  ava: [[8, 9, 'Morning call coverage'], [9.5, 10, 'New client consult (booked)'], [11, 11.5, 'Follow-up visit (booked)'], [13, 14.5, 'Appointment confirmations'], [15, 15.5, 'Consult (booked)']],
  theo: [[8.5, 10, 'Outreach: clinic owners'], [10.5, 11, 'Call booked for Jordan'], [14, 16, 'Webinar follow-ups'], [16.5, 17, 'Call booked for Jordan']],
  mira: [[9, 10, 'Check store orders'], [11, 12, 'Holiday hours page'], [15, 16, 'Broken link check']],
  noor: [[9, 10, 'Send invoices'], [11, 12, 'Match bank transactions'], [14, 14.5, 'Payment reminders']],
  zoe: [[9, 10, 'Write this week’s posts'], [12, 12.5, 'Publish: fall special'], [13, 13.5, 'Inbox sweep: WhatsApp, DMs, Messenger'], [15, 16, 'Reply to comments & DMs']],
  max: [[9, 9.5, 'Daily spend check'], [11, 12, 'Search terms review']],
  hana: [[9, 10, 'Screen new applicants'], [14, 14.5, 'Reply to applicants']],
  quinn: [[8, 8.5, 'Morning market summary'], [9.5, 10, 'Market open: watch list'], [15.75, 16, 'Market close recap']],
  blake: [[11, 11.5, 'Compare tonight’s lines'], [17, 17.5, 'Settle yesterday’s bets']],
  jules: [[8, 8.5, 'Morning crypto summary'], [17, 17.5, 'End-of-day balances']],
  frank: [[9, 10, 'Delaware LLC filing'], [14, 14.5, 'Annual report deadlines']],
  grace: [[10, 11, 'Search new grant programs'], [15, 15.5, 'SBA lender shortlist']],
  victor: [[9.5, 10.5, 'Build investor target list'], [16, 16.5, 'Draft investor update']],
  owen: [[10, 11, 'Collect plumber quotes'], [15, 15.5, 'Check reviews and licenses']],
  maya: [[8.5, 9, 'Check this week’s sales'], [16, 16.5, 'Grocery pickup order for your OK']],
  kai: [[9, 10, 'Compare flights: Denver trip'], [14, 14.5, 'Hotel options near the venue']],
  rosa: [[9.5, 10, 'Ask the team about lunch'], [11, 11.5, 'Place the team lunch order'], [16, 16.5, 'Book Friday’s client dinner']],
  elliot: [[9, 11, 'Research: competitor pricing studies'], [14, 15, 'Write up sources for you']],
  sloane: [[10, 10.5, 'Check supply prices'], [15, 15.5, 'Compare printer options']],
  remy: [[9, 11, 'Plan the fall promo video'], [13, 14, 'Resize photos for each platform'], [15, 16, 'Avatar video draft']],
  jordan: [[10.5, 11, 'Discovery call'], [12, 13, 'Lunch'], [16.25, 16.5, 'Prep (added by Mira)'], [16.5, 17, 'Discovery call: Brightline']],
};

export const ALL_FILES = [
  ['Contact list', 'theo', 'Sheet', 'Jordan, You', '1 min ago'],
  ['Call log', 'ava', 'Sheet', 'Dana, You', '3 min ago'],
  ['Appointment book', 'ava', 'Sheet', 'Everyone', '5 min ago'],
  ['Outreach tracker', 'theo', 'Sheet', 'Jordan, You', '12 min ago'],
  ['Invoice tracker', 'noor', 'Sheet', 'You', '1 hr ago'],
  ['Support tickets', 'ava', 'Sheet', 'Dana, You', 'Today 11:40 AM'],
  ['Website changes', 'mira', 'Sheet', 'You', 'Today 11:10 AM'],
  ['Email templates', 'theo', 'Doc', 'Jordan, You', 'Oct 28'],
];

// ---- Task queue ----
// status: 'active' (working on it now) | 'queued' (up next, in order) | 'done'
// source: 'you' (typed in the to-do prompt) | 'default' (from a default action) | 'role' (part of their normal duties)
export const TASKS = [
  { id: 't0', memberId: 'morgan', title: 'Check in with everyone and send your midday update', status: 'active', progress: 40, source: 'role' },
  { id: 't0b', memberId: 'morgan', title: 'Follow up on Zoe’s fall post (waiting for your OK)', status: 'queued', source: 'role' },
  { id: 't1', memberId: 'ava', title: 'Book a new client consult (on the call now)', status: 'active', progress: 40, source: 'role' },
  { id: 't2', memberId: 'ava', title: 'Confirm tomorrow’s 14 appointments by text', status: 'queued', source: 'default' },
  { id: 't3', memberId: 'ava', title: 'Call back 3 missed calls from this morning', status: 'queued', source: 'you' },
  { id: 't4', memberId: 'theo', title: 'Webinar lead follow-ups (11 of 18 sent)', status: 'active', progress: 61, source: 'you' },
  { id: 't5', memberId: 'theo', title: 'Update the pipeline sheet with today’s replies', status: 'queued', source: 'default' },
  { id: 't6', memberId: 'theo', title: 'Research 10 new leads in [Target industry]', status: 'queued', source: 'you' },
  { id: 't7', memberId: 'mira', title: 'Add holiday hours (Nov 26–27) to the website', status: 'active', progress: 75, source: 'you' },
  { id: 't8', memberId: 'ava', title: 'Triage the inbox and flag anything urgent', status: 'queued', source: 'default' },
  { id: 't8b', memberId: 'mira', title: 'Check this week’s store orders for problems', status: 'queued', source: 'default' },
  { id: 't8c', memberId: 'quinn', title: 'Send the morning market summary', status: 'active', progress: 100, source: 'default' },
  { id: 't8e', memberId: 'blake', title: 'Compare tonight’s lines across your sportsbooks', status: 'queued', source: 'default' },
  { id: 't8f', memberId: 'remy', title: 'Plan a 30-second promo from the 6 fall photos', status: 'active', progress: 35, source: 'you' },
  { id: 't8p', memberId: 'frank', title: 'File the Delaware LLC and request the EIN (for your OK)', status: 'active', progress: 70, source: 'you' },
  { id: 't8q', memberId: 'grace', title: 'Find grants our business qualifies for and check the deadlines', status: 'active', progress: 55, source: 'you' },
  { id: 't8r', memberId: 'victor', title: 'Build a target list of 20 seed investors in our space', status: 'active', progress: 60, source: 'you' },
  { id: 't8o', memberId: 'zoe', title: 'Reply to new WhatsApp and Messenger messages (drafts for your OK)', status: 'active', progress: 80, source: 'default' },
  { id: 't8m', memberId: 'jules', title: 'Send the morning crypto summary (balances and big moves)', status: 'active', progress: 100, source: 'default' },
  { id: 't8n', memberId: 'owen', title: 'Get 3 quotes to fix the leaking sink in the break room', status: 'active', progress: 66, source: 'you' },
  { id: 't8l', memberId: 'maya', title: 'Check this week’s sale prices for everything on the grocery list', status: 'queued', source: 'default' },
  { id: 't8i', memberId: 'kai', title: 'Denver trip (Dec 3–5): compare flights and hotels near the conference', status: 'active', progress: 50, source: 'you' },
  { id: 't8j', memberId: 'rosa', title: 'Collect lunch orders for Thursday’s team lunch (allergies noted)', status: 'active', progress: 75, source: 'default' },
  { id: 't8k', memberId: 'rosa', title: 'Book a table for 6 Friday at 7 PM for the client dinner', status: 'queued', source: 'you' },
  { id: 't8g', memberId: 'elliot', title: 'Research brief: what customers in our industry pay for [service], with sources', status: 'queued', source: 'you' },
  { id: 't8h', memberId: 'sloane', title: 'Compare 3 office printers under $400 (prices + links)', status: 'queued', source: 'you' },
  { id: 't8d', memberId: 'quinn', title: 'Watch list: alert if any holding moves more than 5%', status: 'queued', source: 'default' },
  { id: 't9', memberId: 'noor', title: 'Month-end expense report (starts tomorrow 8 AM)', status: 'queued', source: 'default' },
  { id: 't10', memberId: 'noor', title: 'Send payment reminders on overdue invoices', status: 'queued', source: 'you' },
  { id: 't11', memberId: 'ava', title: 'Reply to 6 open support tickets', status: 'queued', source: 'role' },
  { id: 't12', memberId: 'ava', title: 'Sent 12 appointment reminders', status: 'done', source: 'default' },
  { id: 't13', memberId: 'noor', title: 'Matched 22 bank transactions', status: 'done', source: 'default' },
  { id: 't14', memberId: 'theo', title: 'Draft the proposal for Brightline Dental (20 seats)', status: 'queued', source: 'role' },
  { id: 't15', memberId: 'theo', title: 'Write the weekly forecast for Jordan', status: 'queued', source: 'default' },
  { id: 't16', memberId: 'theo', title: 'Send renewal reminders to 5 clients renewing in December', status: 'queued', source: 'default' },
  { id: 't17', memberId: 'theo', title: 'Prepare the onboarding call for Harbor Dental Group', status: 'queued', source: 'role' },
  { id: 't18', memberId: 'zoe', title: 'Reply to new comments and DMs on Facebook and Instagram', status: 'active', progress: 30, source: 'role' },
  { id: 't19', memberId: 'zoe', title: 'Write the team spotlight post for Wednesday', status: 'queued', source: 'you' },
  { id: 't20', memberId: 'zoe', title: 'Update Google hours: open late Thursdays', status: 'queued', source: 'you' },
  { id: 't21', memberId: 'max', title: 'Review last week’s search terms and block wasteful ones', status: 'active', progress: 80, source: 'default' },
  { id: 't22', memberId: 'max', title: 'Write 3 new ad versions for teeth whitening', status: 'queued', source: 'role' },
  { id: 't23', memberId: 'zoe', title: 'Finish the November newsletter for your review', status: 'queued', source: 'role' },
  { id: 't24', memberId: 'zoe', title: 'Send this week’s review requests', status: 'queued', source: 'default' },
  { id: 't27', memberId: 'hana', title: 'Screen Erin Walsh’s application', status: 'active', progress: 20, source: 'role' },
  { id: 't28', memberId: 'hana', title: 'Send Alicia Gomez an interview reminder', status: 'queued', source: 'role' },
];

// Saved actions you can run with one click instead of typing them every time.
// memberId 'auto' = pick the best team member from the task wording.
// daily = runs by itself every working morning.
export const DEFAULT_ACTIONS = [
  { id: 'd1', title: 'Confirm tomorrow’s appointments by text', memberId: 'ava', daily: true },
  { id: 'd2', title: 'Triage the inbox and flag anything urgent', memberId: 'ava', daily: true },
  { id: 'd3', title: 'Follow up with leads who haven’t replied in 3 days', memberId: 'theo', daily: true },
  { id: 'd4', title: 'Send payment reminders on overdue invoices', memberId: 'noor', daily: false },
  { id: 'd5', title: 'Reply to all open support tickets', memberId: 'ava', daily: false },
  { id: 'd6', title: 'Write a short end-of-day summary for me', memberId: 'mira', daily: false },
];

// Words that hint which role a typed task belongs to (used for auto-assign).
export const TASK_KEYWORDS = {
  ava: ['call', 'phone', 'appointment', 'book', 'booking', 'reschedule', 'confirm', 'text', 'message', 'greet', 'front desk', 'email', 'inbox', 'ticket', 'support', 'refund', 'complaint', 'customer issue', 'return', 'help desk'],
  theo: ['lead', 'prospect', 'sales', 'pipeline', 'outreach', 'cold', 'demo', 'quote', 'deal', 'follow up with lead', 'sell', 'listing', 'list the', 'marketplace', 'ebay', 'craigslist', 'etsy', 'amazon', 'offerup', 'mercari', 'poshmark', 'buyer'],
  mira: ['website', 'site', 'page', 'online store', 'shopify', 'square', 'stripe', 'product', 'checkout', 'menu', 'link'],
  zoe: ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin post', 'social', 'post on', 'reel', 'story', 'comments', 'followers', 'newsletter', 'review request', 'on youtube', 'on instagram', 'on tiktok', 'on facebook', 'post the', 'message', 'messenger', 'whatsapp', 'facebook messenger', 'telegram', 'discord', 'instagram dm', 'dm', 'dms', 'reply to messages', 'inbox', 'port a number', 'port the number', 'number porting', 'telnyx', 'letter of authorization', 'loa'],
  max: ['ads', 'ad campaign', 'campaign', 'budget', 'google ads', 'meta ads', 'cost per lead', 'bid'],
  hana: ['hire', 'hiring', 'job', 'applicant', 'resume', 'interview', 'indeed', 'craigslist', 'ziprecruiter', 'glassdoor', 'candidate', 'onboard', 'hire a', 'new hire', 'receptionist', 'job opening', 'position'],
  quinn: ['invest', 'stocks', 'stock market', 'portfolio', 'market', 'trade', 'shares', 'brokerage', 'dividend'],
  blake: ['bet', 'betting', 'odds', 'bet lines', 'betting lines', 'spread', 'parlay', 'sportsbook', 'fanduel', 'draftkings', 'betmgm', 'prizepicks', 'moneyline', 'over/under', 'player props', 'wager'],
  remy: ['video', 'heygen', 'openart', 'runway', 'avatar', 'capcut', 'edit the photo', 'edit this photo', 'photo edit', 'image edit', 'thumbnail', 'promo video', 'explainer', 'voiceover', 'animation', 'clip'],
  frank: ['llc', 'incorporate', 'incorporation', 'form a company', 'form an llc', 'business formation', 'ein', 'secretary of state', 'register the business', 'register my business', 'annual report', 'good standing', 'trademark', 'articles of', 'registered agent', 'dba', 'duns', 'd&b', 'experian business', 'business credit', 'uspto'],
  grace: ['grant', 'grants', 'loan', 'loans', 'funding program', 'sba loan', 'sbir', 'seed fund', 'cdfi', 'lender', 'ssbci', 'grants.gov', 'apply for a grant', 'low interest loan', 'microloan', 'disaster loan'],
  victor: ['investor', 'investors', 'raise', 'fundraising', 'fundraise', 'seed round', 'series a', 'venture capital', 'angel', 'vc', 'pitch deck', 'crowdfunding', 'wefunder', 'republic', 'startengine', 'cap table', 'data room', 'term sheet', 'investor update'],
  jules: ['crypto', 'cryptocurrency', 'bitcoin', 'btc', 'ethereum', 'solana', 'coinbase', 'kraken', 'gemini', 'binance', 'wallet', 'token', 'altcoin', 'stablecoin', 'usdc', 'blockchain', 'defi', 'nft', 'metamask', 'etherscan'],
  owen: [['plumber', 5], ['plumbing', 5], ['electrician', 5], ['handyman', 5], ['contractor', 5], ['cleaning service', 5], ['cleaner', 5], 'repair', ['landscap', 5], 'lawn', ['movers', 5], ['painter', 5], ['roofer', 5], ['hvac', 5], ['pest control', 5], ['locksmith', 5], 'angi', 'thumbtack', 'taskrabbit', 'houzz', 'nextdoor', 'get quotes', 'freelancer', 'upwork', 'fiverr', 'leak'],
  maya: ['grocery', 'groceries', 'grocery list', 'coupon', 'coupons', 'trader joe', 'kroger', 'safeway', 'aldi', 'publix', 'whole foods', 'produce', 'milk', 'eggs', 'pantry', 'weekly ad', 'ibotta', 'meal plan', 'meal prep'],
  kai: ['flight', 'flights', 'book a flight', 'hotel', 'trip', 'travel', 'airbnb', 'vrbo', 'rental car', 'itinerary', 'directions', 'route to', 'concert', 'tickets', 'ticketmaster', 'expedia', 'kayak', 'vacation', 'airport', 'conference trip'],
  rosa: ['lunch', 'dinner', 'breakfast', 'catering', 'cater', 'food', 'meal', 'meals', 'restaurant', 'reservation', 'book a table', 'uber eats', 'doordash', 'grubhub', 'order food', 'takeout', 'too good to go', 'opentable', 'resy', 'snacks'],
  elliot: ['research', 'paper', 'papers', 'study', 'studies', 'sources', 'citation', 'arxiv', 'google scholar', 'github', 'literature', 'look into', 'evidence', 'find out why'],
  sloane: ['buy', 'shop', 'shopping', 'supplies', 'compare prices', 'cheapest', 'best price', 'best deal', 'alibaba', 'aliexpress', 'supplier', 'wholesale', 'purchase', 'reorder', 'costco', 'walmart', 'best buy', 'home depot'],
  noor: ['invoice', 'payment', 'expense', 'bank', 'bill', 'books', 'receipt', 'payroll', 'tax', 'reconcile'],
};

// ---- Business email ----
export const EMAIL_PROVIDERS = [
  { id: 'google', name: 'Gmail or Google Workspace', short: 'G', tone: 'danger', oauth: true,
    needs: 'Sign in with the Google account for the mailbox. For a shared address like hello@, use an account that has access to it.' },
  { id: 'microsoft', name: 'Outlook or Microsoft 365', short: 'O', tone: 'blue', oauth: true,
    needs: 'Sign in with the Microsoft account for the mailbox. Your IT admin may need to approve the app once.' },
  { id: 'imap', name: 'Other email (IMAP / SMTP)', short: '@', tone: 'gray', oauth: false,
    needs: 'Works with Yahoo, Zoho, iCloud, GoDaddy, Namecheap and most web hosts. Your email provider can give you the server settings.' },
];

export const EMAIL_ABILITIES = {
  read: 'Read emails',
  draft: 'Write drafts',
  send: 'Send emails',
  organize: 'Label, archive & file',
};

// sendMode: 'ask' = every email waits for your OK · 'known' = sends on its own to people already in the conversation · 'auto' = sends on its own
export const SEND_MODES = [
  { id: 'ask', label: 'Ask me first', desc: 'Every email waits for your OK before it goes out.' },
  { id: 'known', label: 'Replies only', desc: 'Replies to existing conversations go out on their own. New emails wait for your OK.' },
  { id: 'auto', label: 'On its own', desc: 'Sends without asking, within the daily limit.' },
];

export const MAILBOXES = [
  { id: 'mb1', provider: 'google', address: 'hello@[yourbusiness].com', members: ['ava'],
    perms: { read: true, draft: true, send: true, organize: true }, sendMode: 'known', dailyLimit: 100,
    signature: 'The team at [Business name]\n[Phone] · [Website]', since: 'Oct 12' },
  { id: 'mb2', provider: 'google', address: 'billing@[yourbusiness].com', members: ['noor'],
    perms: { read: true, draft: true, send: true, organize: false }, sendMode: 'ask', dailyLimit: 40,
    signature: 'Noor, Billing\n[Business name]', since: 'Oct 20' },
];

// status: 'needs-you' (draft waiting for your OK) | 'drafting' | 'replied' | 'handed-off' (sent to a human)
export const EMAILS = [
  { id: 'e1', mailbox: 'mb1', from: 'Dana Ruiz', fromAddr: 'dana@example.com', subject: 'Can I move my Thursday appointment?', time: '2:52 PM',
    body: 'Hi, something came up at work. Is there any chance I could move my Thursday 10 AM to Friday morning instead?\n\nThanks,\nDana',
    handledBy: 'ava', status: 'replied', reply: 'Hi Dana,\n\nNo problem at all. I’ve moved you to Friday at 9:30 AM. You’ll get a reminder text the day before.\n\nThe team at [Business name]' },
  { id: 'e2', mailbox: 'mb1', from: 'Priya Shah', fromAddr: 'priya@newclient.example', subject: 'Pricing for a team of 12?', time: '2:31 PM',
    body: 'Hello,\n\nWe found you through a friend. Could you send pricing for a team of 12 and let me know if you offer a trial?\n\nPriya',
    handledBy: 'ava', status: 'needs-you', why: 'This is a new contact, so it waits for your OK (mailbox is set to “Replies only”).',
    draft: 'Hi Priya,\n\nThanks for reaching out, and please thank your friend for us!\n\nFor a team of 12, pricing is [PRICE] per month. We do offer a [LENGTH] free trial so you can see if it’s a good fit.\n\nWould a quick 15-minute call this week help? Here are a few open times: [TIMES].\n\nThe team at [Business name]' },
  { id: 'e3', mailbox: 'mb2', from: 'Accounts Payable', fromAddr: 'ap@clientco.example', subject: 'Re: Invoice 1043', time: '1:47 PM',
    body: 'Hi Noor,\n\nWe paid this on the 3rd. Can you confirm you received it?\n\nThanks',
    handledBy: 'noor', status: 'needs-you', why: 'Everything from billing@ waits for your OK.',
    draft: 'Hi there,\n\nThanks for following up. I can confirm we received your payment of [AMOUNT] for invoice 1043 on [DATE]. Your account is all paid up.\n\nNoor, Billing\n[Business name]' },
  { id: 'e4', mailbox: 'mb1', from: 'Marcus Lee', fromAddr: 'marcus@example.com', subject: 'Order arrived damaged', time: '12:15 PM',
    body: 'My order arrived with a cracked lid. Photos attached. What can you do?',
    handledBy: 'ava', status: 'handed-off', note: 'Refund requested, sent to Approvals for your OK.' },
  { id: 'e5', mailbox: 'mb1', from: 'Office Supplies Co', fromAddr: 'news@supplies.example', subject: 'Your weekly deals', time: '11:02 AM',
    body: 'This week only: 20% off paper and toner.', handledBy: 'ava', status: 'replied', note: 'Newsletter: labeled “Promotions” and archived.' },
  { id: 'e6', mailbox: 'mb1', from: 'Jordan (you)', fromAddr: 'jordan@[yourbusiness].com', subject: 'Agenda for tomorrow?', time: '10:40 AM',
    body: 'Ava, can you answer the shipping question from yesterday?', handledBy: 'ava', status: 'drafting', note: 'Working on it now.' },
];

// ---- Paid ads ----
export const ADS_PLATFORMS = [
  { id: 'googleads', name: 'Google Ads', short: 'GA', tone: 'blue', covers: 'Google Search, YouTube, Display, Maps & Gmail',
    needs: 'Needs a Google Ads account with billing set up. YouTube ads are run from Google Ads, so this covers YouTube too.' },
  { id: 'metaads', name: 'Meta Ads', short: 'M', tone: 'blue', covers: 'Facebook, Instagram & Messenger',
    needs: 'Needs a Meta ad account in your Business portfolio, with a payment method.' },
  { id: 'microsoftads', name: 'Microsoft Advertising', short: 'MS', tone: 'accent', covers: 'Bing, Yahoo, DuckDuckGo & Microsoft sites',
    needs: 'Needs a Microsoft Advertising account. You can import campaigns from Google Ads.' },
  { id: 'tiktokads', name: 'TikTok Ads', short: 'TT', tone: 'dark', covers: 'TikTok',
    needs: 'Needs a TikTok Ads Manager account.' },
  { id: 'linkedinads', name: 'LinkedIn Ads', short: 'in', tone: 'blue', covers: 'LinkedIn',
    needs: 'Needs a LinkedIn Campaign Manager account linked to your company Page.' },
];

// What needs the owner's OK. Pausing ads and lowering budgets are always allowed (they save money).
export const AD_ASK_FIRST = {
  launch: 'Launching a new campaign',
  raise: 'Raising a budget or bid',
  creative: 'New ad text, images or videos going live',
  targeting: 'Changing who sees the ads',
};

export const AD_ACCOUNTS = {
  googleads: { account: '[Business name] · 123-456-7890', managedBy: 'max', monthlyCap: 2000, spent: 1240, maxChangePct: 20,
    askFirst: { launch: true, raise: true, creative: true, targeting: true }, method: 'oneClick', since: 'Sep 30' },
};

// where: what part of the platform it runs on. results = leads, calls or bookings.
export const CAMPAIGNS = [
  { id: 'c1', platform: 'googleads', name: 'Search · Teeth whitening', where: 'Google Search', status: 'active', daily: 40, spent: 812, results: 31 },
  { id: 'c2', platform: 'googleads', name: 'YouTube · New patient special', where: 'YouTube', status: 'active', daily: 15, spent: 318, results: 6 },
  { id: 'c3', platform: 'googleads', name: 'Maps · Near me', where: 'Google Maps', status: 'paused', daily: 10, spent: 110, results: 4 },
];

// ---- Hiring real people ----

// Hiring software (ATS). They post to Indeed, LinkedIn, ZipRecruiter, Glassdoor & Google for you,
// and give each business its own API key, so no approval wait.
export const HIRING_APPS = [
  { id: 'workable', name: 'Workable', short: 'W', tone: 'accent', postsTo: 'Indeed, LinkedIn, ZipRecruiter, Glassdoor & 200+ boards',
    fields: [{ id: 'subdomain', label: 'Workable subdomain', placeholder: 'yourbusiness' }, { id: 'apiKey', label: 'API access token', secret: true }],
    steps: ['In Workable, open Settings → Integrations → Access token.', 'Generate a token with read and write access to jobs and candidates, and copy it.'], site: 'https://workable.com' },
  { id: 'bamboohr', name: 'BambooHR', short: 'B', tone: 'accent', postsTo: 'Indeed, LinkedIn, ZipRecruiter, Glassdoor',
    fields: [{ id: 'subdomain', label: 'BambooHR subdomain', placeholder: 'yourbusiness' }, { id: 'apiKey', label: 'API key', secret: true }],
    steps: ['In BambooHR, click your name (top right) → API keys.', 'Add a new key, name it after this app, and copy it.'], site: 'https://www.bamboohr.com' },
  { id: 'jazzhr', name: 'JazzHR', short: 'J', tone: 'purple', postsTo: 'Indeed, LinkedIn, ZipRecruiter, Glassdoor & more',
    fields: [{ id: 'apiKey', label: 'API key', secret: true }],
    steps: ['In JazzHR, open Settings → Integrations → JazzHR API.', 'Copy your API key.'], site: 'https://www.jazzhr.com' },
  { id: 'breezy', name: 'Breezy HR', short: 'BZ', tone: 'blue', postsTo: 'Indeed, LinkedIn, ZipRecruiter, Glassdoor & 50+ boards',
    fields: [{ id: 'email', label: 'Breezy login email' }, { id: 'password', label: 'Breezy password', secret: true }],
    steps: ['Breezy connects with your normal login. We exchange it for an access token and don’t keep the password.'], site: 'https://breezy.hr' },
  { id: 'greenhouse', name: 'Greenhouse', short: 'GH', tone: 'accent', postsTo: 'Indeed, LinkedIn, Glassdoor & more',
    fields: [{ id: 'apiKey', label: 'Harvest API key', secret: true }],
    steps: ['In Greenhouse, open Configure → Dev Center → API Credential Management.', 'Create a Harvest API key with access to jobs, candidates, applications and scheduled interviews.'], site: 'https://www.greenhouse.com' },
  { id: 'lever', name: 'Lever', short: 'L', tone: 'dark', postsTo: 'Indeed, LinkedIn, Glassdoor & more',
    fields: [{ id: 'apiKey', label: 'API key', secret: true }],
    steps: ['In Lever, open Settings → Integrations and API → API credentials.', 'Generate a new key with access to postings, opportunities and interviews.'], site: 'https://www.lever.co' },
];

// Places with no API: the AI writes the post, you paste it.
export const MANUAL_BOARDS = [
  { id: 'craigslist', name: 'Craigslist', url: 'https://post.craigslist.org/', note: 'Jobs posts cost a small fee in most cities.' },
  { id: 'fbgroups', name: 'Facebook groups', url: 'https://www.facebook.com/groups/', note: 'Local job and community groups.' },
  { id: 'indeed', name: 'Indeed (free post)', url: 'https://employers.indeed.com/', note: 'Only if you don’t use hiring software, which already posts to Indeed.' },
];

export const JOBS = [
  { id: 'j1', title: 'Front Desk Coordinator', location: '[City, State] · Main office', type: 'Full-time', pay: '$19–$23 / hour', status: 'open', posted: 'Nov 3',
    description: 'We’re looking for a friendly, organized Front Desk Coordinator to greet patients, manage the schedule and keep the office running smoothly.\n\nWhat you’ll do:\n• Greet patients and check them in and out\n• Answer calls and book appointments\n• Verify insurance and collect payments\n\nWhat we offer:\n• Paid time off and holidays\n• Health and dental benefits\n• Weekday hours, no late nights',
    mustHaves: [
      { id: 'm1', text: '1+ year in a front desk, reception or customer service role' },
      { id: 'm2', text: 'Available Monday–Friday, 8 AM–5 PM' },
      { id: 'm3', text: 'Can work on-site at the main office' },
    ],
    niceToHaves: ['Dental or medical office experience', 'Bilingual (English/Spanish)', 'Has used dental scheduling software'],
    postedTo: ['careers', 'workable', 'craigslist'],
    interview: { length: 30, mode: 'Video call', with: 'You (Owner)', autoSchedule: true } },
  { id: 'j2', title: 'Dental Hygienist', location: '[City, State] · North office', type: 'Part-time', pay: '$42–$50 / hour', status: 'draft', posted: null,
    description: 'Part-time hygienist, three days a week.', mustHaves: [{ id: 'm1', text: 'Active state dental hygiene license' }, { id: 'm2', text: 'CPR certification' }],
    niceToHaves: ['Local anesthesia permit'], postedTo: [], interview: { length: 45, mode: 'In person', with: 'You (Owner)', autoSchedule: true } },
];

// stage: new → screening → prime (meets every must-have) → scheduled → interviewed → offer → hired
//        review (a must-have is missing or unclear: a person decides) · declined (only a person can do this)
export const CANDIDATES = [
  { id: 'p1', jobId: 'j1', name: 'Alicia Gomez', source: 'Indeed', applied: 'Nov 6', stage: 'scheduled', interviewAt: 'Tue, Nov 11 · 10:00 AM',
    checks: { m1: ['yes', '3 years as receptionist at Smile Dental (2022–now)'], m2: ['yes', 'Answered screening question: “Yes, weekdays 8–5 work for me.”'], m3: ['yes', 'Lives 10 minutes away (from application)'] },
    niceHits: ['Dental or medical office experience', 'Bilingual (English/Spanish)'],
    summary: 'Strong fit. 3 years at a dental front desk, uses Dentrix, bilingual. Picked Tuesday 10 AM from the times offered.',
    resume: 'Receptionist, Smile Dental · 2022–present\n• Check-in/out for 40+ patients a day\n• Scheduling in Dentrix, insurance verification\n\nCashier, Corner Market · 2019–2022\n\nLanguages: English, Spanish' },
  { id: 'p2', jobId: 'j1', name: 'Ben Carter', source: 'Careers page', applied: 'Nov 8', stage: 'prime', interviewAt: null, invited: 'Sent 3 interview times, waiting for a reply',
    checks: { m1: ['yes', '2 years, front desk at Riverside Hotel'], m2: ['yes', 'Answered screening question: “Yes.”'], m3: ['yes', 'Answered screening question: “Yes.”'] },
    niceHits: [], summary: 'Meets all requirements. Hotel front desk, no medical office experience yet.',
    resume: 'Front Desk Agent, Riverside Hotel · 2023–present\n• Guest check-in, phones, reservations\n\nBarista · 2021–2023' },
  { id: 'p3', jobId: 'j1', name: 'Chloe Park', source: 'Craigslist', applied: 'Nov 8', stage: 'review',
    checks: { m1: ['yes', '18 months, receptionist at a law firm'], m2: ['unclear', 'Wrote: “I have class Tuesday mornings until spring.”'], m3: ['yes', 'Answered screening question: “Yes.”'] },
    niceHits: ['Bilingual (English/Spanish)'], summary: 'Good experience, but may not be free Tuesday mornings until spring. Your call.',
    resume: 'Receptionist, Hale & Ward LLP · 2024–present\n• Phones, calendars, client check-in\n\nStudent, [Community College] (part-time)' },
  { id: 'p4', jobId: 'j1', name: 'Derek Liu', source: 'Indeed', applied: 'Nov 9', stage: 'review',
    checks: { m1: ['no', 'No front desk or customer service roles listed (warehouse work 2020–now)'], m2: ['yes', 'Answered screening question: “Yes.”'], m3: ['yes', 'Answered screening question: “Yes.”'] },
    niceHits: [], summary: 'Doesn’t show front desk or customer service experience. The AI won’t turn anyone down, so you decide.',
    resume: 'Warehouse Associate, [Company] · 2020–present\n• Inventory, shipping, forklift certified' },
  { id: 'p5', jobId: 'j1', name: 'Erin Walsh', source: 'Indeed', applied: 'Today', stage: 'screening',
    checks: {}, niceHits: [], summary: 'Reading resume and screening answers…', resume: '' },
];

export const HIRING_SETTINGS = {
  tellCandidates: true,   // mention in every post and reply that AI helps review applications
  blind: false,           // hide names while screening
  replyWithin: 'hour',    // how fast the AI first replies to new applicants
};

export { AGENT_HELPER, AGENT_TASKS } from './browserAgent.js';

// ---- Zoe's unified chat inbox (sample) ----
export const CHAT_INBOX = {
  ok: true,
  apps: [
    { id: 'whatsapp', name: 'WhatsApp', signedIn: true, hasReader: true, conversations: [
      { from: '[Customer]', text: 'Hi! Are you open this Saturday?', time: '2:40 PM', fromYou: false },
      { from: '[Supplier]', text: 'You: Thanks, got it', time: '1:05 PM', fromYou: true },
    ] },
    { id: 'telegram', name: 'Telegram', signedIn: true, hasReader: true, conversations: [
      { from: '[Lead]', text: 'Can you send pricing?', time: '11:20 AM', fromYou: false },
    ] },
    { id: 'slack', name: 'Slack', signedIn: true, hasReader: false, conversations: [] },
    { id: 'discord', name: 'Discord', signedIn: false, hasReader: false, conversations: [] },
    { id: 'teams', name: 'Teams', signedIn: false, hasReader: false, conversations: [] },
    { id: 'googlechat', name: 'Google Chat', signedIn: false, hasReader: false, conversations: [] },
  ],
  settings: { forwardPhone: '', apps: { whatsapp: { forward: true } }, ignore: ['Spam Bot'], messageUrls: {}, customSites: [], notify: { facebook: { forward: true } } },
};

// ---- Post analytics (sample) ----
export const ANALYTICS = (() => {
  const day = 864e5, now = Date.now();
  const posts = [
    { id: 'p1', at: new Date(now - 2 * day).toISOString(), platform: 'instagram', caption: 'Office tour Reel', media: 'video', likes: 2310, comments: 84, shares: 120, views: 14200 },
    { id: 'p2', at: new Date(now - 4 * day).toISOString(), platform: 'facebook', caption: 'Fall special: cleaning + exam', media: 'image', likes: 540, comments: 61, shares: 38, views: 5200 },
    { id: 'p3', at: new Date(now - 6 * day).toISOString(), platform: 'tiktok', caption: '3 ways to whiter teeth', media: 'video', likes: 8800, comments: 213, shares: 640, views: 51000 },
    { id: 'p4', at: new Date(now - 9 * day).toISOString(), platform: 'x', caption: 'Now open late Thursdays', media: 'text', likes: 42, comments: 7, shares: 5, views: 1800 },
    { id: 'p5', at: new Date(now - 12 * day).toISOString(), platform: 'youtube', caption: 'Meet the team', media: 'video', likes: 390, comments: 48, shares: 22, views: 9400 },
    { id: 'p6', at: new Date(now - 20 * day).toISOString(), platform: 'instagram', caption: 'Patient smile makeover', media: 'image', likes: 1760, comments: 55, shares: 70, views: 10200 },
  ].map((p) => ({ ...p, engagement: p.likes + p.comments + p.shares }));
  return { posts, metricsAvailable: true };
})();
