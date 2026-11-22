# Platform approvals checklist

One-click **Connect** buttons use *your company's* developer app on each platform. Most platforms
review that app before it can work for customers. Until they do, customers connect with **their own
keys** (built into the Social media and Email pages).

When a platform approves you, set its value to `true` in `src/config.js`. The **Connect** button then
turns on for everyone.

> Platform rules, prices and review times change often. Check each platform's current developer
> docs before applying. Times below are rough.

---

## Do these first (they apply to almost every platform)

- [ ] **Public website** on your own domain, with your product name and contact details.
- [ ] **Privacy policy page**: what data you read (emails, posts, messages), why, how long you keep it, and how to delete it.
- [ ] **Terms of service page.**
- [ ] **Data deletion page or endpoint** (Meta requires one): how a customer removes their data.
- [ ] **App icon** and a short description of the app.
- [ ] **A test account** reviewers can sign in with, with sample data.
- [ ] **A short screen recording for each permission**, showing exactly where your app uses it (for example, "AI drafts a reply → owner approves → reply posts to Facebook").
- [ ] **Registered business details** (legal name, address, tax ID). Meta and LinkedIn verify these.

The app doesn't have privacy policy, terms or data deletion pages yet. They'll need to be added.

---

## Start this week (slowest)

### Google: Gmail ("Sign in with Google" on the Email page) · `google_email`
- [ ] Create a Google Cloud project and set up the OAuth consent screen. Verify your domain in Google Search Console.
- [ ] Ask only for the scopes you need. Reading mail (`gmail.readonly` / `gmail.modify`) is **restricted**. Sending only (`gmail.send`) is **sensitive**.
- [ ] Submit for verification (brand + scopes) with the screen recordings.
- [ ] For restricted scopes: pass a **CASA security assessment** with a Google-approved lab. It costs money and is **renewed yearly**.
- Rough time: several weeks to a few months.
- Until then: customers use a **Google app password** (already built).

### Meta: Facebook, Instagram, WhatsApp · `facebook`, `instagram`, `whatsapp`
- [ ] Create a Meta Business portfolio and complete **Business Verification**.
- [ ] Create one Meta app (Business type) and add the Facebook Login for Business, Instagram and WhatsApp products.
- [ ] Request **Advanced Access** through App Review for each permission, with a recording for each:
  - Facebook: `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_messaging`
  - Instagram: `instagram_basic`, `instagram_content_publish`, `instagram_manage_comments`, `instagram_manage_messages`
- [ ] WhatsApp: apply to be a **Tech Provider** so customers can use Embedded Signup.
- [ ] Add your privacy policy, terms and data deletion URLs to the app settings.
- Rough time: a few days to a few weeks, and rejections with resubmits are common.
- Until then: customers use their **own Meta app** in development mode (already built).

### TikTok · `tiktok`
- [ ] Register at developers.tiktok.com and create an app with **Login Kit** and the **Content Posting API**.
- [ ] Submit for app review, then pass the **audit** for public posting (until then, posts are private only).
- Rough time: weeks.
- Until then: not available (own keys can't post publicly).

### LinkedIn Pages · `linkedin`
- [ ] Create an app tied to your company's LinkedIn Page and verify it.
- [ ] Apply for the **Community Management API** (it has to be the only product on that app).
- [ ] Move from Development tier to Standard tier.
- Rough time: weeks.
- Until then: not available.

---

## Next

### Google: YouTube · `youtube`
- [ ] Same Google Cloud project. Verify the `youtube.upload` and `youtube.force-ssl` scopes.
- [ ] Complete the **YouTube API Services audit**, which allows public uploads and raises quota.
- Until then: own keys work, but uploaded videos stay private.

### Google Business Profile · `gbp`
- [ ] Submit the Business Profile API access request form from Google.
- Until then: not available.


### Reddit · `reddit`
- [ ] Apply for API access under Reddit's developer terms. Commercial use may need a separate agreement.

---

## No review needed

### Microsoft: Outlook / Microsoft 365 · `microsoft_email` (already `true`)
- [ ] Register a **multi-tenant** app in Microsoft Entra with Microsoft Graph delegated permissions `Mail.ReadWrite`, `Mail.Send`, `offline_access`.
- [ ] Recommended: complete **Publisher verification** (needs a Microsoft AI Cloud Partner Program ID) so customers' admins see a "verified" badge.
- Many business tenants need their admin to approve the app once.

### X (Twitter) · `x`
- [ ] Buy an X API plan that fits your posting volume, and set up OAuth 2.0 with PKCE.
- No review, but it's a monthly cost. Set `x: true` once the plan is active.


---

## Paid ads

Ads spend real money. Reviewers look hard at spending controls, so show the monthly cap and the
"ask me first" rules in your recordings. Your backend must enforce both. The browser only shows them.

### Google Ads (includes YouTube ads) · `googleads`
- [ ] Create a Google Ads **manager account** for your company and apply for a **developer token** in API Center.
- [ ] Apply for **Basic access** (or Standard later) with a short design doc that explains what your tool does.
- [ ] Use the same Google Cloud project as Gmail and YouTube. The `adwords` scope also needs OAuth verification.
- Rough time: days to a couple of weeks for the token, plus Google OAuth verification.
- Until then: customers use their own developer token (partial: Google reviews theirs too, usually within days).
- YouTube: the API can report on, pause and adjust YouTube campaigns. Check which YouTube campaign types can currently be *created* through the API.

### Meta Ads (Facebook, Instagram) · `metaads`
- [ ] Same Meta app and Business Verification as above.
- [ ] Request **Advanced Access** for `ads_management`, `ads_read` and `business_management` through App Review.
- [ ] Apply for the higher **Marketing API access tier** for better rate limits.
- Until then: customers use their own system user token (works right away for their own ad accounts).

### Microsoft Advertising · `microsoftads` (already `true`)
- [ ] Request a developer token in the Microsoft Advertising Developer Portal (self-serve) and reuse your Microsoft Entra app.

### TikTok Ads · `tiktokads`
- [ ] Register as a developer at business-api.tiktok.com and apply for Marketing API access.

### LinkedIn Ads · `linkedinads`
- [ ] Apply for the **Advertising API** product (Development tier, then Standard).

---

## Hiring real people

### Google for Jobs (free, no approval)
- [ ] Each business's careers page (`/careers/<job>`) must include **JobPosting structured data** (schema.org JSON-LD): title, description, datePosted, validThrough, employmentType, hiringOrganization, jobLocation, baseSalary.
- [ ] Use the **Google Indexing API** (allowed for job pages) to tell Google right away when a job is posted or closed. Needs a Google Cloud service account added as an owner in Search Console.
- [ ] Remove or mark expired jobs right away. Google penalizes stale listings.

### Indeed, LinkedIn Jobs, ZipRecruiter, Glassdoor
- Partner-only. Reach them through the customer's hiring software (Workable, BambooHR, JazzHR, Breezy, Greenhouse, Lever), which each use a customer API key. No approval needed from you.
- Optional later: a unified hiring API (Merge, Kombo, and others) to support many hiring tools with one integration.
- Optional later: apply to Indeed's partner program if you build your own applicant tracking.

### Craigslist, Facebook groups
- No posting API. The app writes the post and the owner pastes it. Don't automate posting: Craigslist's terms forbid it.

### Legal checklist before launch (talk to an employment lawyer)
- [ ] **NYC Local Law 144:** if NYC employers use AI to screen, they need a yearly independent bias audit, a public summary, and notice to candidates.
- [ ] **Illinois:** AI Video Interview Act (if you ever analyze video interviews), plus 2026 changes to the Human Rights Act on AI in hiring.
- [ ] **Colorado AI Act:** covers "high-risk" AI used in hiring decisions.
- [ ] **EU / UK customers:** EU AI Act treats hiring AI as high-risk; GDPR applies to resumes.
- [ ] **US federal:** Title VII, ADA and ADEA still apply. Keep screening limited to job-related must-haves and keep the evidence log.
- [ ] **Pay transparency:** many states require pay ranges in posts (the app already requires one).
- [ ] **Data retention:** decide how long resumes are kept, and let candidates ask for deletion.

---

## Partner-only (contact them)

- **Yelp** (`yelp`): Yelp doesn't offer review replies or messaging to other apps today.
