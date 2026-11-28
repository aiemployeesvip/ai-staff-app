# AI Staff

A desktop app that runs a small "AI team" for a business: it posts to social media,
and reads/answers direct messages — driven from the app or by text message. Posting and
message-reading happen in a dedicated **AI browser** (a separate Chrome the app controls),
so your normal browser is untouched and you sign in to each site once.

> **Free and open source (AGPL-3.0).** No trial, no license key.
>
> **Low VRAM by design.** Everything runs locally on one gaming laptop: **RTX 4070 Laptop GPU (8 GB VRAM) + 32 GB RAM**.
> Posting needs no AI at all; the optional local AI (Bonsai brain, GUI-Owl eyes, speech-to-text, text-to-speech) fits in 8 GB.

## What it's good at
- **Small businesses that can't afford a social-media person**: one click posts the same thing to six networks.
- **Never missing a customer**: every DM inbox in one place, plus an AI receptionist that answers texts *and phone calls*
  on a free TextNow number (see [Bonsai Phone Engine](https://github.com/aiemployeesvip/bonsai-phone-engine)).
- **Running your business from your phone**: text the app to post, reply or run a desktop task.
- **Speed and reliability**: posts replay recordings you made by hand (no model guessing), as fast as a person, out of sight.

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
| `server/` | Backend: posting, messages, notifications, TextNow helper |
| `server/recipes/` | The recorded posting steps shipped with the app |
| `src/` | The web UI (React) |
| `desktop/` | The Electron app shell |
| `scripts/` | `services.mjs` (DB + browser launcher), `build-server.mjs` (bundle+obfuscate) |

## Not in the repo (kept private)
- `server/.env` — the TextNow shared secret (the app runs without it; defaults are used)
- License signing keys — live only on the owner's machine

## Related projects
- [GUI-Owl Agent](https://github.com/aiemployeesvip/gui-owl-agent): local AI that clicks and types on your desktop (used for text-message tasks).
- [Bonsai Phone Engine](https://github.com/aiemployeesvip/bonsai-phone-engine): the TextNow text + call receptionist pipeline.
- [Motion Studio](https://github.com/aiemployeesvip/motion-studio): 3D VTuber/animation studio with AI camera moves.

## Licence
GNU Affero General Public License v3.0; see `LICENSE`.

