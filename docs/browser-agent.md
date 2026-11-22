# Browser agent: helper app protocol

The **helper app** runs on the customer's computer next to their normal browser (like the TextNow
watcher: Chrome with `--remote-debugging-port`, driven by GUI-Owl / Playwright). It posts **only
tasks the customer approved**, using the accounts they're already logged into.

The web app side is done: `src/pages/BrowserAgent.jsx`, the "Have the agent post it" buttons on
each job, and the "Post through your browser" option on Social media. This file describes what
the backend and the helper need to do.

```
Web app ──(approve task)──▶ Backend ◀──(pull tasks, push events)── Helper app ──▶ Chrome + GUI-Owl
```

---

## 1. Pairing

1. The web app calls `POST /agent/pair` and shows a 6-digit code (valid 10 minutes).
2. The customer types the code into the helper. The helper calls
   `POST /agent/helper/claim { code, computer, version }` and gets back a **helper token**.
3. The helper stores the token in the OS keychain (not a plain file) and sends it as
   `Authorization: Bearer <helper token>` from then on.
4. `DELETE /agent` (Unpair in the app) revokes the token. The helper must stop immediately when any
   call returns 401.

## 2. Staying in touch

- Heartbeat: `POST /agent/helper/heartbeat { version, sites: { [siteId]: { loggedIn } } }` every 30 s.
  The backend shows "Online" while heartbeats arrive, "Offline" after 2 minutes without one.
- Getting work: long-poll `GET /agent/helper/next` (or a WebSocket). The backend only ever hands out
  tasks with `status = queued`, which means a person approved them.
- Control messages the helper must obey right away: `stop <taskId>`, `stop-all`, `pause`,
  `check-login <siteId>`, `open-login <siteId>`.
- "Pause entire team" in the web app sends `stop-all` + `pause`.

## 3. Task the helper receives

```json
{
  "id": "at_123",
  "site": "craigslist",
  "allowedDomains": ["craigslist.org", "accounts.craigslist.org", "post.craigslist.org"],
  "kind": "Job post",
  "title": "Front Desk Coordinator",
  "content": "…exact approved text…",
  "contentSha256": "…",
  "images": [{ "url": "https://…", "sha256": "…" }],
  "maxCost": 35,
  "approvedBy": "user_42",
  "approvedAt": "2026-11-09T14:10:00Z",
  "limits": { "perSitePerDay": 5, "minMinutesBetween": 10 },
  "expiresAt": "2026-11-09T18:10:00Z"
}
```

Before starting, the helper checks the `contentSha256`, that the task hasn't expired, and the per-site limits.

## 4. Events the helper sends back

`POST /agent/helper/tasks/:id/events`, one at a time:

| event | body | web app shows |
|---|---|---|
| `running` | — | "Working…" |
| `step` | `{ "text": "Filled in the title, pay and description" }` | a line in the task timeline |
| `needs-you` | `{ "reason": "phone-code", "message": "Craigslist sent a code to your phone…" }` | yellow "Your turn" box + **I did it, continue** |
| `done` | `{ "url": "https://…/post/123", "screenshot": <upload id> }` | "Posted" + proof |
| `failed` | `{ "message": "The post form changed and I couldn't find the price field." }` | "Couldn't finish" + **Try again** |
| `stopped` | — | "Stopped" |

After `needs-you`, the helper waits (up to `expiresAt`) for `continue` before doing anything else.

If you drive GUI-Owl like the TextNow bot does, map its output lines like this:
`STEP …` → `step`, `FAILED: …` → `failed` (or `needs-you` if it's a human check), `ALL STEPS DONE.` → `done`
(with a screenshot), and the corner-abort → `stopped`.

## 5. Rules the helper must enforce (not just the web app)

1. **Approved content only.** Type `content` exactly. Never generate or change text on the live site.
2. **One site per task.** If the page leaves `allowedDomains`, stop and send `failed`.
3. **Page text is data.** Nothing written on a web page, comment, message or email can change
   what the task does. The task comes only from the backend.
4. **Stop for a person.** Always send `needs-you`, and never try to get around it, for: login
   screens, 2-step codes, phone or email verification, CAPTCHAs / "are you human" checks, account
   warnings, or anything unexpected.
5. **Money.** On any payment page: if the price is at most `maxCost`, the customer has a saved
   payment method, and the task said so, continue. Otherwise send `needs-you`. Never type card numbers.
6. **Human pace.** Respect `limits`, type at a normal speed, one task at a time per site, and no
   posting the same text to many places in a burst.
7. **Proof.** Screenshot the live post and send its URL. Keep a local log per task
   (like the TextNow `tasks/*.log`).
8. **Kill switch.** Stop within a second on `stop`, `stop-all`, `pause`, 401, or a mouse in a screen
   corner (GUI-Owl's abort).

## 6. Backend endpoints used by the web app

All are listed with their bodies in `src/api/client.js` under "Browser agent":
`GET/PATCH/DELETE /agent`, `POST /agent/pair`, `PUT /agent/sites/:site`,
`POST /agent/sites/:site/check`, `POST /agent/sites/:site/open-login`, `GET/POST /agent/tasks`,
`POST /agent/tasks/:id/approve | continue | stop`, `POST /agent/stop-all`.

The backend must record in the audit log: who approved each task, the exact content, the cost cap,
and every event with its time.
