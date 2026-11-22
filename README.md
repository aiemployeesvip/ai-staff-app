# AI Staff Platform – front end

A React app for hiring and managing AI employees: team dashboard, team chat, approvals,
per-member workspaces (calendar, sheets, files), reports,
connected apps, audit log, settings and onboarding.

There is a real backend in `server/` (MongoDB + Bonsai + GUI-Owl + real email). With it running,
**sign-in, Email and computer tasks are live**; every other page still shows sample data.

## Run it live (real backend)

Three terminals, from this folder, in your desktop session (GUI-Owl needs the screen):

```bash
npm run db        # 1. start MongoDB (local, data in ~/.local/share/ai-staff/mongo)
npm run server    # 2. start the backend on 127.0.0.1:8787 (checks Bonsai + GUI-Owl on startup)
npm run dev       # 3. start the website at http://localhost:5173
```

Bonsai (port 8082) and GUI-Owl (port 8081) must already be running (your `start_models.sh`).
`.env.local` contains `VITE_API_URL=/api`, which makes the website use the backend. Delete it
to go back to sample data only.

**Connect Gmail:**
1. Turn on 2-Step Verification for the Google account.
2. Create an app password at <https://myaccount.google.com/apppasswords>.
3. In the app, go to **Email → Connect a mailbox → Gmail or Google Workspace → Use a Google app
   password**, and paste it in.

The server tests that it can read and send, stores the password encrypted, and reads the last
3 days of mail. After that it checks every 60 seconds. Bonsai sorts each email and drafts replies.
**Nothing is sent until you press Approve & send.**

Safety checks in the server, independent of the AI:
- emails that try to give the AI orders get no draft and are flagged as possible scams;
- drafts that mention refunds, money, passwords or personal details need an "I checked this" tick;
- replies with unfilled `[blanks]` can't be sent;
- a daily send limit applies to each mailbox.

**Computer tasks:** on **Browser agent**, type a task and press **Preview steps**. GUI-Owl plans it
without touching anything. **Approve & run** runs exactly those steps; push the mouse into a screen
corner to stop it.

Server settings: `server/.env` (copy from `server/.env.example`).

## Desktop app (site tabs)

```bash
npm run app        # starts the database, backend and website, then opens the desktop app on My team
```

Close the desktop window to stop everything. (`npm run desktop` opens just the window, if the rest is
already running.)

On **My team → Zoe → Site tabs**, open Instagram, Facebook, TikTok, LinkedIn, X or YouTube
inside the app (Craigslist is on **Hana → Hiring apps**):
- you sign in once and it stays signed in on this computer, with a separate profile per site;
- **Let the AI look** sends a screenshot of the tab to GUI-Owl (port 8081), which says what it sees.

Site tabs are sandboxed: the sites can't reach the app or the computer. In a normal web browser
the section only explains how to open the desktop app, because these sites refuse to load inside
other web pages. The files are in `desktop/` (`main.cjs`, `preload.cjs`, `sites.cjs`).

## Run it (sample data only)

You need **Node.js** (LTS) and **VS Code**.

1. Unzip this folder somewhere easy, like your Documents folder.
2. Open VS Code → **File › Open Folder…** → pick the `ai-staff-app` folder.
3. Open the terminal inside VS Code: **Terminal › New Terminal**.
4. Run these two commands:

   ```bash
   npm install
   npm run dev
   ```

5. Your browser opens at **http://localhost:5173**. If it doesn't, open that address yourself.

Leave the terminal running while you work. Every time you save a file, the browser updates
by itself. Press **Ctrl + C** in the terminal to stop it.

## Where things are

```
src/
  App.jsx              List of pages and their URLs (#/team, #/chat, …)
  store.jsx            App-wide state: team, approvals, pause-all, chat, apps
  router.jsx           Small URL router (#/member/theo)
  styles.css           Colors, fonts and shared styles (design tokens at the top)
  api/client.js        ← THE place the app talks to your backend
  data/mockData.js     Sample data (roles, team, messages, reports, …)
  components/
    Sidebar.jsx        The left menu
    ui.jsx             Buttons, toggles, tabs, avatars, pills, icons
  pages/               One file per screen
    Dashboard.jsx  Hire.jsx  RoleSetup.jsx  Approvals.jsx  Member.jsx
    TeamChat.jsx  Reports.jsx  Workspace.jsx
    Tasks.jsx  Social.jsx  Email.jsx  Ads.jsx  Hiring.jsx  Job.jsx  Login.jsx
    Integrations.jsx  AuditLog.jsx  Settings.jsx  Onboarding.jsx
```

## Common changes

- **Rename the product:** search the project for `[Product]` (Ctrl/Cmd + Shift + F).
- **Change colors:** edit the variables at the top of `src/styles.css`.
- **Add or edit a role you can hire:** `ROLE_CATALOG` in `src/data/mockData.js`.
- **Add a page:** create `src/pages/MyPage.jsx`, add it to `PAGES` in `src/App.jsx`,
  and add a menu link in `src/components/Sidebar.jsx`.

## Connecting your backend

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_API_URL` to your backend's address, e.g. `VITE_API_URL=http://localhost:8000`.
3. Make your backend answer the endpoints listed in `src/api/client.js`
   (for example `GET /team`, `POST /approvals/:id`, `POST /team/pause-all`).
4. Restart `npm run dev`.

Until `VITE_API_URL` is set, the app uses the sample data and nothing leaves your computer.

### Sign in

Every page is behind the sign-in screen (`src/pages/Login.jsx`). In sample mode any email and
password works. Once a backend is connected, it must answer `POST /auth/login`, `/auth/signup`,
`/auth/forgot`, `/auth/logout` and `GET /auth/me`, and check passwords itself. The front end only
keeps the session token, which it sends as `Authorization: Bearer <token>` on every request.
“Continue with Google / Microsoft / Apple” sends the browser to `GET /auth/oauth/:provider`; your
backend sends it back to `/#/login?token=…` when done.

### Browser agent

`src/pages/BrowserAgent.jsx`. For sites with no app connection (Craigslist, Indeed free posts,
Facebook groups, TikTok, LinkedIn, Google Business Profile, Yelp), a helper
app on the customer's computer posts in their own logged-in browser, but only posts they approved.
It stops and asks the customer for logins, phone codes, "are you human" checks and payments
above the approved amount. "Pause entire team" stops it too. The site list is in
`src/data/browserAgent.js`, and the helper protocol is in `docs/browser-agent.md`.

### Business email

`src/pages/Email.jsx` connects Gmail / Google Workspace and Outlook / Microsoft 365 through their own
sign-in (`GET /email/connect/:provider`, backend sends the browser back to `/#/email?connected=1`),
or any other host with IMAP/SMTP settings (`POST /email/mailboxes`; the backend tests and stores the
password encrypted). Each mailbox has its own people, permissions (read, draft, send, organize),
sending rule (ask first / replies only / on its own), daily limit and signature. Drafts that need
your OK show on the same page. All endpoints are listed in `src/api/client.js`.

### One-click Connect vs. "use your own keys"

Most platforms must approve your app before one-click **Connect** works. Until then, customers can
connect with their own developer keys (guides and fields are in `src/data/platformKeys.js`). Turn
on one-click Connect per platform in `src/config.js` as approvals come through. The application
checklist is in `docs/platform-approvals.md`.

### Hiring real people

`src/pages/Hiring.jsx` (jobs, where they're posted, fair-hiring rules) and `src/pages/Job.jsx`
(applicants for one job). Jobs go to a careers page that appears in Google's job search, and to
the customer's hiring software (Workable, BambooHR, JazzHR, Breezy, Greenhouse, Lever), which
posts to Indeed, LinkedIn and others. Craigslist and Facebook groups get a copy-and-paste
post. The AI reads resumes, checks the owner's must-haves (showing the evidence for each) and books
interviews with applicants who meet all of them. It never rejects anyone: only a person can.

### Paid ads

`src/pages/Ads.jsx` connects Google Ads (which includes YouTube ads), Meta Ads (Facebook and Instagram),
Microsoft Advertising, TikTok Ads and LinkedIn Ads. Every account needs a monthly spending cap
and "ask me first" rules, and there's a **Pause all ads** button. Pausing the AI team does not stop
ads already running on the platforms. Your backend must enforce the cap and rules.

### Social media

`src/pages/Social.jsx` connects Facebook, Instagram, TikTok, YouTube, X, LinkedIn,
Reddit, Google Business Profile, Yelp and WhatsApp Business.
The list lives in `SOCIAL_PLATFORMS` in `src/data/mockData.js`. Connecting sends the browser to
`GET /social/:platform/connect`, where your backend runs that platform's login (OAuth) and then
sends the browser back to `/#/social?connected=<platform>`.

## Build for hosting

```bash
npm run build
```

This creates a `dist/` folder you can upload to any static web host.
