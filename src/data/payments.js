// ============================================================================
//  Payment methods: the debit/credit cards your AI team may spend from, and the
//  rules for each kind of spending.
//
//  CARD NUMBERS ARE NEVER STORED HERE. A real card is added through the payment
//  processor's secure form (e.g. Stripe), which gives back only a reference plus
//  brand / last 4 / expiry. The AI never sees or types card numbers.
// ============================================================================

export const PAYMENT_METHODS = [
  { id: 'pm1', kind: 'credit', brand: 'Visa', last4: '4242', exp: '08/28', name: 'Business Visa', isDefault: true },
  { id: 'pm2', kind: 'debit', brand: 'Mastercard', last4: '5100', exp: '03/27', name: 'Operating account debit', isDefault: false },
];

// What the AI team spends money on, which card pays, and the limits.
// paidVia: 'platform' = the site bills the card saved in ITS OWN billing settings (add it there once);
//          'processor' = charged to the card on file here, through the payment processor.
export const SPEND_RULES = [
  { id: 'ads', name: 'Ads', who: 'max', covers: 'Google, Meta, Microsoft, TikTok and LinkedIn ads', card: 'pm1', monthlyLimit: 2000, askEach: false, paidVia: 'platform',
    note: 'Ad platforms charge the card saved in their own billing. Add this card once in each ad account (Max → Site tabs → Billing). Max’s monthly cap still applies.' },
  { id: 'jobs', name: 'Job posts', who: 'hana', covers: 'Craigslist fees and sponsored job posts', card: 'pm1', monthlyLimit: 150, askEach: true, paidVia: 'platform',
    note: 'Job sites charge the card saved in your employer account. Hana stops at checkout if the price is over what you approved.' },
  { id: 'phone', name: 'Texts & calls', who: 'ava', covers: 'Your business phone number and text messages', card: 'pm2', monthlyLimit: 100, askEach: false, paidVia: 'processor' },
  { id: 'software', name: 'Software & subscriptions', who: 'mira', covers: 'Apps your team uses, and renewals', card: 'pm1', monthlyLimit: 300, askEach: true, paidVia: 'processor' },
  { id: 'travel', name: 'Travel & tickets', who: 'kai', covers: 'Flights, hotels, stays, rental cars, rides and event tickets', card: 'pm1', monthlyLimit: 1500, askEach: true, paidVia: 'platform',
    note: 'Travel sites charge the card saved in your own account. Kai stops before paying and asks you for each booking.' },
  { id: 'meals', name: 'Team meals', who: 'rosa', covers: 'Team lunches, catering and client dinners', card: 'pm1', monthlyLimit: 800, askEach: false, paidVia: 'platform',
    note: 'Delivery apps charge the card saved in your business account. Rosa orders within this monthly budget and asks you before anything bigger.' },
  { id: 'groceries', name: 'Groceries', who: 'maya', covers: 'Grocery pickup and delivery orders', card: 'pm1', monthlyLimit: 600, askEach: true, paidVia: 'platform',
    note: 'Grocery sites charge the card saved in your account. Maya fills the cart and asks you before every checkout.' },
  { id: 'services', name: 'Hired services', who: 'owen', covers: 'Pros and freelancers you hire: repairs, cleaning, moving, design…', card: 'pm1', monthlyLimit: 1000, askEach: true, paidVia: 'platform',
    note: 'Service sites charge the card saved in your account. Owen asks you before every booking, and you pay the pro only for work you approved.' },
  { id: 'other', name: 'Other purchases', who: null, covers: 'Anything else a task needs, after you approve it', card: null, monthlyLimit: 0, askEach: true, paidVia: 'processor' },
];

export const CHARGES = [
  { id: 'ch1', date: 'Nov 11', what: 'Google Ads · Search: Teeth whitening', rule: 'ads', who: 'max', amount: 41.2, card: 'pm1' },
  { id: 'ch2', date: 'Nov 10', what: 'Craigslist job post · Front Desk Coordinator', rule: 'jobs', who: 'hana', amount: 35, card: 'pm1' },
  { id: 'ch3', date: 'Nov 10', what: 'Google Ads · YouTube: New patient special', rule: 'ads', who: 'max', amount: 14.8, card: 'pm1' },
  { id: 'ch4', date: 'Nov 9', what: 'Text messages (212)', rule: 'phone', who: 'ava', amount: 3.37, card: 'pm2' },
  { id: 'ch5', date: 'Nov 1', what: 'Microsoft 365 renewal (you approved)', rule: 'software', who: 'mira', amount: 66, card: 'pm1' },
  { id: 'ch6', date: 'Nov 1', what: 'Phone number, monthly', rule: 'phone', who: 'ava', amount: 1.15, card: 'pm2' },
];
