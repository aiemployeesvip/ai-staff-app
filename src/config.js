// ============================================================================
//  Which "one-click Connect" sign-ins are ready to use.
//
//  One-click Connect uses YOUR company's developer app on each platform, and
//  most platforms must review and approve that app first (see
//  docs/platform-approvals.md). Until a platform is set to true here, customers
//  see "Coming soon" for one-click Connect and use their own keys instead
//  (where the platform allows it).
//
//  When a platform approves your app, change its value to true.
// ============================================================================

export const ONE_CLICK_READY = {
  // Email
  google_email: false,   // Gmail: needs Google verification + yearly security assessment
  microsoft_email: true, // Outlook / Microsoft 365: no review; register your app in Microsoft Entra

  // Social
  facebook: false,
  instagram: false,
  whatsapp: false,
  x: false,              // no review, but needs a paid X API plan on your account
  youtube: false,
  tiktok: false,
  linkedin: false,
  reddit: false,
  gbp: false,
  yelp: false,

  // Paid ads
  googleads: false,      // needs a Google Ads developer token with Basic access + Google OAuth verification
  metaads: false,        // needs Meta App Review (ads_management) + Business Verification
  microsoftads: true,    // no review; developer token is self-serve
  tiktokads: false,      // needs TikTok Marketing API approval
  linkedinads: false,    // needs LinkedIn Advertising API approval
};
