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

## Install: everything you need

### Windows (easiest)
1. Download **`ai-staff-windows.zip`** from the [Releases page](https://github.com/aiemployeesvip/ai-staff-app/releases) and unzip it (for example to `Documents\AI Staff`).
2. Double-click **`Start AI Staff.bat`**. The first time, it installs **Node.js LTS** and **Google Chrome** with winget if they're missing
   (say Yes to the prompts; if it installed Node, run the .bat again), then runs `npm install` (a few minutes).
3. The first start also downloads the database (MongoDB, about 600 MB) into `%APPDATA%\ai-staff`. After that it starts in seconds.
4. Three things open: a black window (leave it open; closing it stops the app), the **AI browser** (a separate Chrome with its own sign-ins), and the **AI Staff** window.

### Linux / macOS
```bash
# needs Node.js 20+ (nodejs.org or nvm) and Google Chrome
git clone https://github.com/aiemployeesvip/ai-staff-app && cd ai-staff-app
npm install
npm run app          # starts the database, the AI browser, the backend and the app window
```

### First-time setup inside the app
1. Create your account in the app window.
2. **Sign-ins:** click each network (Instagram, Facebook, X, TikTok, LinkedIn, YouTube) and log in once in the AI browser.
3. **Phone setup:** open TextNow in the AI browser, sign in or sign up (free number), type that number in, and add your own cell number.
   Then text **help** to your TextNow number for the list of commands.
4. Post something from the composer. It posts to every network you picked, out of sight.

### Train your AI (no coding)
Open **Train your AI** in the menu:
1. Pick a site (Instagram, Facebook, X, TikTok, LinkedIn, YouTube).
2. Press **Start** and make one post by hand in the AI's browser. The page shows each step as it sees it.
3. Press **Done**. Your steps become a recording it replays, and a **lesson** goes into its memory.

Every automatic post after that also becomes a lesson (what worked, or which step broke and why), and they're all listed on
the same page. **Learn from past posts** turns your older logs into lessons too. Lessons are stored locally in
`lessons/lessons.jsonl` and, when [Hindsight](https://github.com/vectorize-io/hindsight) is running on :8888, in its
memory bank `bonsai-tasks`, where the Bonsai brain reads them before it works on a task. From the command line:
`node server/agent/learn.js` learns from new logs, and `node server/agent/learn.js --list facebook` shows the lessons.

### Optional: the local AI (answers texts and calls, desktop tasks)
Posting and message reading need **no AI**. For the AI receptionist and voice, set up the model servers from
[Bonsai Phone Engine](https://github.com/aiemployeesvip/bonsai-phone-engine) (Bonsai brain :8082, voice :8083, ears :8084),
and for desktop tasks by text, [GUI-Owl Agent](https://github.com/aiemployeesvip/gui-owl-agent) (eyes :8081).
AI Staff finds them on those ports automatically; change them in `server/.env` (see `server/.env.example`).

### Requirements
- Windows 10/11, macOS or Linux; 8 GB RAM is enough without the AI
- Node.js 20+ and Google Chrome (the Windows .bat installs both)
- About 1 GB of free disk (app + database); the optional AI needs about 9 GB more and an 8 GB NVIDIA GPU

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

## Not in the repo
- `server/.env`: your own settings (the app runs without it; defaults are used)

## Related projects
- [GUI-Owl Agent](https://github.com/aiemployeesvip/gui-owl-agent): local AI that clicks and types on your desktop (used for text-message tasks).
- [Bonsai Phone Engine](https://github.com/aiemployeesvip/bonsai-phone-engine): the TextNow text + call receptionist pipeline.
- [Motion Studio](https://github.com/aiemployeesvip/motion-studio): 3D VTuber/animation studio with AI camera moves.

## Licence
GNU Affero General Public License v3.0; see `LICENSE`.

