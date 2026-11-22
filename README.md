# AI Staff

A desktop app that runs a small "AI team" for a business: it posts to social media,
and reads/answers direct messages — driven from the app or by text message. Posting and
message-reading happen in a dedicated **AI browser** (a separate Chrome the app controls),
so your normal browser is untouched and you sign in to each site once.

> Proprietary. All rights reserved — see `LICENSE.txt`. Each install runs free for 14 days,
> then locks (no license keys are being issued yet).

## What it does
- **Post everywhere at once** — Instagram, Facebook (incl. Reels), X, TikTok, LinkedIn, YouTube.
  Posting replays steps recorded by hand (no AI needed). A "live split-screen" mode posts to four
  sites at once, each in its own quarter of the screen.
- **Messages in one place** — every chat inbox under one tab; read and reply from the app.
- **Text-message control** — text the app's number to post or reply (e.g. `Morgan "caption"`),
  and get new DMs / notifications forwarded to your phone. Texting runs through a free TextNow number.

## Requirements
- **Windows, macOS, or Linux**
- **Node.js 20+** and **Google Chrome** (the installer's `.bat` files install these if missing)
- ~500 MB free disk (the app downloads its own database on first run)

## Run it (from source, for testing)
```
npm install
npm run app
```
On Windows you can instead double-click **`Start AI Staff.bat`**.
This starts the database, the AI browser, the backend, and the app window. First launch:
open **Phone setup**, connect TextNow, then **Sign-ins** to log into your social accounts in the AI browser.

## Build the installer (.exe / .dmg / AppImage)
```
npm run dist:win     # Windows installer  (or: npm run dist for the current OS)
```
On Windows you can instead double-click **`Build Installer.bat`**. Output lands in `dist-installer/`.
This bundles and **obfuscates** the server, compiles the UI, and packages everything with electron-builder.
See **`BUILD-WINDOWS.md`** for details. (The Windows installer build is configured but not yet verified end-to-end.)

## Project layout
| Path | What |
|---|---|
| `server/` | Backend: posting, messages, notifications, TextNow helper, license gate |
| `server/recipes/` | The recorded posting steps shipped with the app |
| `src/` | The web UI (React) |
| `desktop/` | The Electron app shell |
| `scripts/` | `services.mjs` (DB + browser launcher), `build-server.mjs` (bundle+obfuscate), `make-license.mjs` |

## Not in the repo (kept private)
- `server/.env` — the TextNow shared secret (the app runs without it; defaults are used)
- License signing keys — live only on the owner's machine
