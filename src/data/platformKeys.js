// ============================================================================
//  "Use your own keys": how a business connects a platform with its OWN
//  developer app, so it can start right away without waiting for your
//  platform approvals.
//
//  support: 'yes' | 'partial' (works with limits, see caveat) | 'no'
//  fields:  what the customer pastes in. secret: true fields are masked.
//  steps:   the short how-to shown next to the fields.
//
//  Platforms change their developer sites often. Check these steps against
//  the platform's current docs before launch.
// ============================================================================

const META_APP_STEPS = [
  'Go to developers.facebook.com, sign in with the Facebook account that manages your business, and choose “Create app”. Pick the “Business” type.',
  'In the app, open App settings → Basic and copy the App ID and App secret.',
];

export const SOCIAL_KEYS = {
  facebook: {
    support: 'yes',
    site: 'https://developers.facebook.com/apps',
    time: 'About 15 minutes',
    steps: [
      ...META_APP_STEPS,
      'Open Tools → Graph API Explorer. Choose your app, then “Get Page access token” and pick your business Page.',
      'Allow pages_manage_posts, pages_read_engagement, pages_manage_engagement and pages_messaging, then copy the token.',
    ],
    fields: [
      { id: 'appId', label: 'App ID' },
      { id: 'appSecret', label: 'App secret', secret: true },
      { id: 'pageToken', label: 'Page access token', secret: true, help: 'We turn this into a long-lasting token for you.' },
    ],
    caveat: 'Keep the app in Development mode. It works for your own Page without Meta’s review.',
  },
  instagram: {
    support: 'yes',
    site: 'https://developers.facebook.com/apps',
    time: 'About 15 minutes',
    steps: [
      'Make sure your Instagram is a Business or Creator account and is linked to your Facebook Page.',
      ...META_APP_STEPS,
      'Add the “Instagram” product to the app, then generate an access token for your Instagram account.',
      'Allow instagram_basic, instagram_content_publish, instagram_manage_comments and instagram_manage_messages, then copy the token and your Instagram account ID.',
    ],
    fields: [
      { id: 'appId', label: 'App ID' },
      { id: 'appSecret', label: 'App secret', secret: true },
      { id: 'accountId', label: 'Instagram account ID' },
      { id: 'token', label: 'Access token', secret: true },
    ],
    caveat: 'Already set up Facebook? You can use the same Meta app.',
  },
  whatsapp: {
    support: 'yes',
    site: 'https://developers.facebook.com/apps',
    time: 'About 20 minutes',
    steps: [
      ...META_APP_STEPS,
      'Add the “WhatsApp” product and add your business phone number.',
      'In Meta Business Settings → System users, create a system user, give it access to the app and your WhatsApp account, and generate a permanent token.',
      'Copy the phone number ID and WhatsApp Business account ID from the app’s WhatsApp → API setup page.',
    ],
    fields: [
      { id: 'phoneId', label: 'Phone number ID' },
      { id: 'wabaId', label: 'WhatsApp Business account ID' },
      { id: 'token', label: 'Permanent access token', secret: true },
    ],
    caveat: 'Message limits start low and go up once Meta verifies your business.',
  },
  x: {
    support: 'yes',
    site: 'https://developer.x.com/en/portal/dashboard',
    time: 'About 10 minutes',
    steps: [
      'Sign in to the X developer portal with your business X account and sign up for an API plan.',
      'Create a project and app. Under User authentication settings, set app permissions to “Read and write and Direct message”.',
      'Under Keys and tokens, copy the API key and secret, then generate and copy the Access token and secret.',
    ],
    fields: [
      { id: 'apiKey', label: 'API key' },
      { id: 'apiSecret', label: 'API key secret', secret: true },
      { id: 'accessToken', label: 'Access token' },
      { id: 'accessSecret', label: 'Access token secret', secret: true },
    ],
    caveat: 'X charges for API access. The free plan only allows a small number of posts a month.',
  },
  youtube: {
    support: 'partial',
    site: 'https://console.cloud.google.com/',
    time: 'About 20 minutes',
    steps: [
      'In Google Cloud Console, create a project and turn on “YouTube Data API v3”.',
      'Set up the OAuth consent screen and add the Google account that owns your channel as a test user.',
      'Create an OAuth client ID (type: Web application) and copy the client ID and secret.',
      'After you save, you’ll sign in to Google once to allow access to your channel.',
    ],
    fields: [
      { id: 'clientId', label: 'OAuth client ID' },
      { id: 'clientSecret', label: 'OAuth client secret', secret: true },
    ],
    caveat: 'Replies to comments and stats work right away. Videos uploaded this way stay private until Google audits the project.',
  },
  reddit: {
    support: 'partial',
    site: 'https://www.reddit.com/prefs/apps',
    time: 'About 5 minutes',
    steps: [
      'Signed in as your business Reddit account, open reddit.com/prefs/apps and choose “create another app”. Pick “script”.',
      'Copy the client ID (under the app name) and the secret.',
    ],
    fields: [
      { id: 'clientId', label: 'Client ID' },
      { id: 'clientSecret', label: 'Client secret', secret: true },
      { id: 'username', label: 'Reddit username' },
      { id: 'password', label: 'Reddit password', secret: true },
    ],
    caveat: 'Reddit may ask new apps to apply for API access first.',
  },
  tiktok: { support: 'no', why: 'TikTok only lets reviewed apps post publicly. Posts from your own unreviewed app would be private.' },
  linkedin: { support: 'no', why: 'Posting as a company Page needs LinkedIn’s approval, even with your own app.' },
  gbp: { support: 'no', why: 'Google approves every app that uses the Business Profile API.' },
  yelp: { support: 'no', why: 'Yelp doesn’t let other apps reply to reviews or messages.' },
};

// ---- Email ----

export const GMAIL_APP_PASSWORD_STEPS = [
  'Turn on 2-Step Verification for the Google account (myaccount.google.com → Security).',
  'Go to myaccount.google.com/apppasswords, create an app password named after this app, and copy the 16-letter code.',
  'Paste it below as the password. (If you use Google Workspace and don’t see App passwords, your admin has turned them off.)',
];

export const MICROSOFT_APP = {
  site: 'https://entra.microsoft.com/',
  time: 'About 15 minutes (needs a Microsoft 365 admin)',
  steps: [
    'In the Microsoft Entra admin center, open App registrations → New registration. Name it after this app and choose “Accounts in this organizational directory only”.',
    'Open API permissions → Add a permission → Microsoft Graph → Application permissions. Add Mail.ReadWrite and Mail.Send, then click “Grant admin consent”.',
    'Open Certificates & secrets → New client secret, and copy the secret value right away.',
    'From the Overview page, copy the Application (client) ID and Directory (tenant) ID.',
  ],
  fields: [
    { id: 'tenantId', label: 'Directory (tenant) ID' },
    { id: 'clientId', label: 'Application (client) ID' },
    { id: 'clientSecret', label: 'Client secret value', secret: true },
  ],
  caveat: 'Tip: your admin can limit the app to just the mailboxes you connect (Exchange “application access policy”).',
};

// ---- Paid ads ----

export const ADS_KEYS = {
  googleads: {
    support: 'partial',
    site: 'https://ads.google.com/aw/apicenter',
    time: 'About 20 minutes, then Google reviews your developer token',
    steps: [
      'Create a Google Ads manager account (free) at ads.google.com/home/tools/manager-accounts and link your ad account to it.',
      'In the manager account, open Admin → API Center, accept the terms and apply for a developer token. Copy it.',
      'In Google Cloud Console, create a project, turn on the “Google Ads API”, set up the OAuth consent screen (add yourself as a test user) and create an OAuth client ID (Web application).',
      'Copy the client ID and secret, plus your ad account ID and manager account ID (the 10-digit numbers at the top of Google Ads).',
      'After you save, you’ll sign in to Google once to allow access.',
    ],
    fields: [
      { id: 'developerToken', label: 'Developer token', secret: true },
      { id: 'clientId', label: 'OAuth client ID' },
      { id: 'clientSecret', label: 'OAuth client secret', secret: true },
      { id: 'customerId', label: 'Ad account ID', placeholder: '123-456-7890' },
      { id: 'loginCustomerId', label: 'Manager account ID', placeholder: '987-654-3210' },
    ],
    caveat: 'Google reviews every developer token before it works on real ad accounts, usually within a few business days. Until then it only works with test accounts. YouTube: the AI can report on, pause and adjust YouTube campaigns, but Google may not allow every YouTube campaign type to be created this way.',
  },
  metaads: {
    support: 'yes',
    site: 'https://business.facebook.com/settings/system-users',
    time: 'About 15 minutes',
    steps: [
      'Use the Meta app from your Facebook setup, or create one at developers.facebook.com (Business type). Add the “Marketing API” product.',
      'In Meta Business Settings → Users → System users, add a system user (Admin) and assign it your ad account with “Manage campaigns”.',
      'Choose “Generate new token”, pick your app, and allow ads_management, ads_read and business_management. Copy the token.',
      'Copy your ad account ID from Ads Manager (it starts with act_).',
    ],
    fields: [
      { id: 'appId', label: 'App ID' },
      { id: 'appSecret', label: 'App secret', secret: true },
      { id: 'adAccountId', label: 'Ad account ID', placeholder: 'act_1234567890' },
      { id: 'token', label: 'System user access token', secret: true },
    ],
    caveat: 'Works without Meta’s review for your own ad accounts, with lower rate limits.',
  },
  microsoftads: {
    support: 'yes',
    site: 'https://developers.ads.microsoft.com/Account',
    time: 'About 15 minutes',
    steps: [
      'Sign in to the Microsoft Advertising Developer Portal with your Microsoft Advertising login and request a developer token. Copy it.',
      'In the Microsoft Entra admin center, register an app, add a client secret, and copy the client ID and secret.',
      'Copy your Account ID and Customer ID from Microsoft Advertising (Settings → Accounts).',
      'After you save, you’ll sign in to Microsoft once to allow access.',
    ],
    fields: [
      { id: 'developerToken', label: 'Developer token', secret: true },
      { id: 'clientId', label: 'Application (client) ID' },
      { id: 'clientSecret', label: 'Client secret', secret: true },
      { id: 'accountId', label: 'Account ID' },
      { id: 'customerId', label: 'Customer ID' },
    ],
  },
  tiktokads: { support: 'no', why: 'TikTok approves every app that uses its Marketing API.' },
  linkedinads: { support: 'no', why: 'LinkedIn approves every app that uses its Advertising API.' },
};
