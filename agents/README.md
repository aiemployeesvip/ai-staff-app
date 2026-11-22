# AI employee tools

Each AI employee (role) has one folder, and each platform it works on has its own subfolder.
A platform folder lists the **tools** the AI can call there: what each one does, its exact
inputs (JSON Schema, which AI models read), its limits, and the safety rules.

```
agents/
  check.mjs                       ← run this to test everything
  (shared tool code lives in ../agent-kit/)
  social-media-manager/
    _shared.js                    reply to comments, read comments/messages, stats
    facebook/  instagram/  tiktok/  youtube/  x/  linkedin/  reddit/
    google-business-profile/  yelp/  whatsapp/  facebook-groups/
  hr-recruiting/
    core/                         read resumes, check must-haves, offer & book interviews
    careers-page/  google-jobs/  hiring-software/  indeed/  craigslist/
    linkedin-jobs/  ziprecruiter/  glassdoor/  facebook-groups/
  paid-ads-manager/
    _shared.js                    campaigns, reports, pause, budgets + the spending-cap rules
    google-ads/  youtube-ads/  facebook-instagram-ads/  microsoft-ads/  tiktok-ads/  linkedin-ads/
```

## Test it

```bash
npm run check:agents                 # everything
npm run check:agents -- instagram    # one platform (or a role name, e.g. hr-recruiting)
```

Every platform goes through three checks, offline (nothing is posted or spent):

1. **Setup:** names, descriptions, inputs, endpoints and examples are filled in correctly.
2. **Practice:** every tool runs once with its example input, in dry-run mode.
3. **Safety:**
   - anything public or costly goes to Approvals;
   - text limits refuse long input;
   - ads can't pass the monthly cap or run without one, and pausing is never blocked;
   - HR can't turn anyone down.

### Live testing (`--live`), once a business is connected

```bash
AGENT_API_URL=http://localhost:8000 AGENT_API_TOKEN=… npm run check:agents -- --live facebook
```

Your backend needs to answer:
- `GET /connections/:role/:platform/test` → `{ ok, account, missingPermissions: [] }`
- every tool's endpoint with the header **`X-Dry-Run: 1`**: check everything with the platform but
  **don't post or spend**. Google Ads (`validate_only`) and Meta Ads (`execution_options: validate_only`)
  support this directly. For the others, check the token, permissions and input, then stop before
  the final publish call.
- browser tools: `POST /agent/tasks` with `dryRun: true` → the helper only checks it's logged in.

## Status of each platform

| status | meaning |
|---|---|
| `ready` | works now |
| `own-keys` | works now with the business's own developer keys; one-click after platform approval |
| `browser-only` | no usable API yet; runs through the browser agent (`docs/browser-agent.md`) |
| `via-hiring-software` | reached through the business's hiring software (Workable, BambooHR…) |
| `waiting-approval` | defined and tested offline, but unusable until the platform approves our app |

## Add a platform

1. Copy a similar folder (e.g. `social-media-manager/reddit/`) and edit it.
2. Add one import line to the role's `index.js`.
3. Run `npm run check:agents -- <name>` until it passes.

## Important

- These checks prove the tools are well-formed and the safety rules work. **The backend must
  enforce the same rules** (spending cap, approvals, never rejecting applicants), because a model
  can be wrong and the browser can be bypassed. The HR "rejection message" check is a keyword
  filter, a safety net and not a guarantee.
- Platform limits (caption lengths, hashtag counts, posting caps) change. Each folder's `notes`
  says what to re-check against the platform's docs.
- Connection details shown in the web app live in `src/data/` (`platformKeys.js`, `browserAgent.js`,
  `mockData.js`). If you add a platform here, add it there too so customers can connect it.
