# Social Media Manager

**A free AI team for small businesses.** Post to six social networks with one click, answer every DM from one inbox,
and run it all by text message. You can also teach it how you post, just by doing it once.

![License: PolyForm Noncommercial 1.0.0](https://img.shields.io/badge/license-PolyForm%20Noncommercial%201.0.0-orange)
![Windows | macOS | Linux](https://img.shields.io/badge/runs%20on-Windows%20%7C%20macOS%20%7C%20Linux-informational)
![No AI needed to post](https://img.shields.io/badge/posting-no%20AI%20needed-success)

> **Free and open source (AGPL-3.0).** No trial, no license key.
>
> **Low VRAM by design.** Posting needs **no AI at all**. The optional local AI (Bonsai brain, GUI-Owl eyes, speech-to-text,
> text-to-speech) runs on one gaming laptop: **RTX 4070 Laptop GPU (8 GB VRAM) + 32 GB RAM**.

![Train your AI: it watches you post once and turns your steps into a recording and a lesson](docs/screenshots/train-watching.png)

## What it's good at

- **Small businesses that can't afford a social-media person:** one click posts the same thing to Instagram,
  Facebook (and Reels), X, TikTok, LinkedIn and YouTube.
- **Never missing a customer:** every DM inbox in one place, plus an AI receptionist that answers texts *and phone calls*
  on a free TextNow number ([AI Phone Studio](https://github.com/aiemployeesvip/ai-phone-studio)).
- **Running your business from your phone:** text the app to post, reply, or run a desktop task.
- **Speed and reliability:** posting replays steps you recorded by hand (no model guessing), as fast as a person and out of sight.
- **Getting better over time:** every post becomes a lesson, and you can see them all.

| Post everywhere at once | Phone setup, step by step |
|---|---|
| ![Social media composer](docs/screenshots/composer.png) | ![Phone setup](docs/screenshots/phone.png) |

## Quick start

| Windows | macOS | Linux |
|---|---|---|
| Download **`social-media-manager-windows.zip`** from [Releases](https://github.com/aiemployeesvip/social-media-manager/releases), unzip it, and double-click **`Start Social Media Manager.bat`** | Install [Node.js 20+](https://nodejs.org) and Chrome, download the repo (Code → Download ZIP, or `git clone`), and double-click **`Start Social Media Manager.command`** | `git clone https://github.com/aiemployeesvip/social-media-manager && cd social-media-manager && npm install && npm run app` |

- **Windows:** the first time, the `.bat` installs **Node.js** and **Google Chrome** with winget if they're missing. Say Yes;
  if it installed Node, run the `.bat` again.
- **macOS:** if Gatekeeper blocks the `.command` file, right-click it and choose **Open** once.
- **Everyone:** the first start downloads the database (MongoDB, about 600 MB). After that it starts in seconds.

Three things open: a terminal window (leave it open; closing it stops the app), the **AI browser** (a separate Chrome with
its own sign-ins, so your normal browser is untouched), and the **Social Media Manager** window.

**Just want to look around?** `npm run dev` with an empty `VITE_API_URL` opens it in **sample mode**: any email and password
sign you in, and every page shows sample data (the screenshots here are from sample mode).

## First-time setup (inside the app)

1. **Create your account** in the app window.
2. **Sign-ins:** click each network and log in once in the AI browser.
3. **Phone setup:** open TextNow in the AI browser, sign in or sign up (free number), type that number in, and add your
   own cell number. Then text **help** to your TextNow number for the list of commands.
4. **Post** something from the composer. It goes to every network you picked, out of sight.

## Train your AI (no coding)

Open **Train your AI** in the menu:

1. **Pick a site:** Instagram, Facebook, X, TikTok, LinkedIn or YouTube.
2. **Press Start** and make one post by hand in the AI's browser. The page lists each step as it sees it.
3. **Press Done.** Your steps become a recording it replays, and a **lesson** goes into its memory.

Every automatic post after that also becomes a lesson: what worked, or which step broke and why. **Learn from past posts**
turns older logs into lessons too.

![What your AI has learned](docs/screenshots/train-learned.png)

Lessons are kept in `lessons/lessons.jsonl` (in the app's data folder) and, when [Hindsight](https://github.com/vectorize-io/hindsight)
is running on :8888, in its memory bank `bonsai-tasks`, where the Bonsai brain reads them before it works on a task.
Command line: `node server/agent/learn.js` learns from new logs; `node server/agent/learn.js --list facebook` shows the lessons.

## Optional: the local AI

Posting and message reading need **no AI**. To add the AI receptionist (texts and calls) and the voice, set up the model
servers from [AI Phone Studio](https://github.com/aiemployeesvip/ai-phone-studio) (brain :8082, voice :8083, ears :8084).
For desktop tasks by text, add [GUI-Owl Agent](https://github.com/aiemployeesvip/gui-owl-agent) (eyes :8081). Both have
`setup_models.py` and `start_models.py` for Windows, macOS and Linux. Social Media Manager finds them on those ports automatically;
change them in `server/.env` (see `server/.env.example`).

## Requirements

| | |
|---|---|
| System | Windows 10/11, macOS 12+, or Linux |
| Software | Node.js 20+ and Google Chrome (or Microsoft Edge) |
| Memory | 8 GB RAM is enough without the AI |
| Disk | about 1 GB (app + database); the optional AI needs about 9 GB more |
| GPU | none for posting; an 8 GB NVIDIA GPU for the optional AI |

App data lives in `%APPDATA%\ai-staff` (Windows), `~/Library/Application Support/ai-staff` (macOS) or
`~/.local/share/ai-staff` (Linux).

## Build an installer

```bash
npm run dist:win     # Windows .exe (or: npm run dist for the current OS: .dmg on macOS, AppImage on Linux)
```
On Windows you can double-click **`Build Installer.bat`** instead. The output goes to `dist-installer/`. See `BUILD-WINDOWS.md`.
(The installer build is configured but not yet verified end to end; running from source as above is the tested path.)

## Project layout

| Path | What |
|---|---|
| `server/` | backend: posting, messages, notifications, TextNow helper, lessons (`server/agent/learn.js`) |
| `server/recipes/` | the recorded posting steps shipped with the app |
| `src/` | the web UI (React) |
| `desktop/` | the Electron app shell |
| `scripts/` | `services.mjs` (database + AI browser launcher for every OS), `build-server.mjs` (bundle) |

## Related projects
[GUI-Owl Agent](https://github.com/aiemployeesvip/gui-owl-agent) ·
[AI Phone Studio](https://github.com/aiemployeesvip/ai-phone-studio) ·
[Motion Studio](https://github.com/aiemployeesvip/motion-studio)

## Licence
**PolyForm Noncommercial License 1.0.0** (see `LICENSE`).

- **Free for noncommercial use:** personal projects, hobbies, study, research, teaching, and use by charities, schools,
  public research groups and government bodies. You can change it and share your changes under the same licence.
- **No commercial use.** Using it to make money, in a business, or in a paid product or service needs a separate
  commercial licence from us: ask by opening an issue on this repository.
- Copies downloaded before 28 November 2026 were released under AGPL-3.0 and stay under AGPL-3.0; this licence applies
  from that date on.

The local AI models it can use keep their own licences; check their model cards.
