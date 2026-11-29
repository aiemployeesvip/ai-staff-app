# Connecting Google (one-time setup)

Google **blocks sign-in inside embedded browsers** (our Site tabs, and anything built on
Chromium automation — Electron, Puppeteer, Playwright, CEF). This is on purpose and can't be
worked around with a user-agent change or a setting. So Social Media Manager signs into Google the way
Google supports for desktop apps: it opens Google's real sign-in in your **normal browser**,
then uses each service's **official API** (Calendar, Gmail, YouTube, Google Ads).

You create a free OAuth client once. No password is ever stored, and we never see it.

## 1. Create a Google Cloud project
1. Go to <https://console.cloud.google.com/> and sign in.
2. Top bar → project picker → **New Project** → name it (e.g. "Social Media Manager") → **Create**.

## 2. Enable the APIs you'll use
APIs & Services → **Library**, and enable each one you want:
- **Google Calendar API**
- **Gmail API**
- **YouTube Data API v3**
- **Google Ads API** (only if you'll manage ads)

## 3. Configure the consent screen
APIs & Services → **OAuth consent screen**:
- User type **External** → Create.
- Fill app name, your support email, developer email. Save.
- **Scopes**: you can leave this and just add scopes at sign-in; the app requests Calendar,
  Gmail send/read, YouTube upload/read, and Ads.
- **Test users**: add the Google account(s) your AI employees will use. While the app is in
  "Testing", only these accounts can connect (that's fine — you don't need Google to review
  the app for your own use).

## 4. Create the OAuth client
APIs & Services → **Credentials** → **Create credentials** → **OAuth client ID**:
- Application type: **Desktop app**.
- Name it, **Create**.
- Copy the **Client ID** (and Client secret, if shown).

> We use a loopback redirect (`http://127.0.0.1:<random port>`) with PKCE. For a Desktop-app
> client you do **not** register a redirect URI, and the client secret isn't truly secret —
> PKCE is what protects the exchange.

## 5. Give Social Media Manager the client id
Pick one:

**Environment variables** (simplest):
```bash
export GOOGLE_OAUTH_CLIENT_ID="123...apps.googleusercontent.com"
export GOOGLE_OAUTH_CLIENT_SECRET="..."   # only if the console gave you one
# Google Ads only, also needs a developer token (Ads account → API Center):
export GOOGLE_ADS_DEVELOPER_TOKEN="..."
```
Then launch the desktop app from that shell.

**Or the JSON file** the console downloads: save it as
`google-oauth-client.json` in the app's userData folder
(Linux: `~/.config/ai-staff-app/`, macOS: `~/Library/Application Support/ai-staff-app/`,
Windows: `%APPDATA%/ai-staff-app/`).

## 6. Connect in the app
Open the desktop app → **Sign-ins** → the **Google** card → **Connect Google**. Your browser
opens Google's sign-in; approve; come back. The card shows **Connected as you@gmail.com**.

## What works after connecting
- **Calendar** — read upcoming events, book appointments.
- **Gmail** — send mail, read recent mail.
- **YouTube** — read your channel, upload videos.
- **Google Ads** — list accessible accounts (needs the developer token above).

Tokens are stored encrypted on this computer only (`google-tokens.bin` in userData) and
refresh themselves. **Disconnect** in the same card revokes and deletes them.
