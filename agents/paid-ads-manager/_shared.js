// Ad tools most ad platforms share, with the money rules built in.
//
// ctx.settings for an ad account (from the Ads page):
//   monthlyCap, spentThisMonth, daysLeftInMonth, maxChangePct,
//   activeDailyTotal (sum of daily budgets of RUNNING campaigns),
//   askFirst: { launch, raise, creative, targeting }, budgets: { [campaign_id]: current daily budget }
import { tool } from '../../agent-kit/define.js';
import { int, list, num, obj, oneOf, str } from '../../agent-kit/schema.js';

/**
 * Refuse anything that could push this month's spend over the owner's cap.
 * newDaily = the campaign's daily budget after the change. campaignId = a RUNNING campaign
 * being changed (its old budget is swapped for the new one); leave it out for new/resumed campaigns.
 */
export function capGuard(newDaily, ctx, campaignId) {
  const s = ctx.settings || {};
  if (!s.monthlyCap) return 'This ad account has no monthly spending cap. The owner must set one first.';
  const days = s.daysLeftInMonth ?? 30;
  const current = (campaignId && s.budgets?.[campaignId]) || 0;
  const othersDaily = Math.max(0, (s.activeDailyTotal || 0) - current);
  const projected = (s.spentThisMonth || 0) + (othersDaily + newDaily) * days;
  if (projected > s.monthlyCap) return `That could reach about $${Math.round(projected)} this month, over the $${s.monthlyCap} cap.`;
  return null;
}

/** A budget change needs approval if it raises spend beyond the allowed ±% or "ask before raising" is on. */
function budgetNeedsOk(i, ctx) {
  const s = ctx.settings || {};
  const cur = s.budgets?.[i.campaign_id];
  if (cur == null) return true;                       // unknown current budget: ask
  if (i.daily_budget <= cur) return false;            // lowering saves money: allowed
  const pct = ((i.daily_budget - cur) / cur) * 100;
  return !!s.askFirst?.raise || pct > (s.maxChangePct ?? 0);
}

export function adTools(p, name, { campaignTypes, extra = [] } = {}) {
  return [
    tool({
      name: `${p}_list_campaigns`,
      description: `List the business’s ${name} campaigns with status, daily budget and this month’s spend.`,
      input: obj({ status: oneOf(['all', 'active', 'paused'], 'Which campaigns') }),
      endpoint: `GET /ads/${p}/campaigns`,
      example: { status: 'all' },
    }),
    tool({
      name: `${p}_get_report`,
      description: `Get ${name} results for a date range: spend, impressions, clicks, conversions (leads/calls/bookings), cost per result.`,
      input: obj({ days: int('Last this-many days', { minimum: 1, maximum: 90 }), campaign_id: str('Optional: one campaign only') }, ['days']),
      endpoint: `GET /ads/${p}/report`,
      example: { days: 7 },
    }),
    tool({
      name: `${p}_pause_campaign`,
      description: `Pause a ${name} campaign right away. Always allowed (it saves money). Use when results are bad or the owner asks.`,
      input: obj({ campaign_id: str('The campaign'), reason: str('Why (saved in the audit log)') }, ['campaign_id', 'reason']),
      endpoint: `POST /ads/${p}/campaigns/:campaign_id/pause`, needsApproval: () => false,
      example: { campaign_id: 'c3', reason: 'Cost per lead doubled this week' },
    }),
    tool({
      name: `${p}_resume_campaign`,
      description: `Turn a paused ${name} campaign back on. Starts spending again, so it asks the owner first.`,
      input: obj({ campaign_id: str('The campaign'), reason: str('Why') }, ['campaign_id', 'reason']),
      endpoint: `POST /ads/${p}/campaigns/:campaign_id/resume`, spends: true,
      guard: (i, ctx) => capGuard(ctx.settings?.budgets?.[i.campaign_id] || 0, ctx),
      example: { campaign_id: 'c3', reason: 'Owner asked to restart the Maps campaign' },
    }),
    tool({
      name: `${p}_set_daily_budget`,
      description: `Change a ${name} campaign’s daily budget. Lowering is allowed; raising past the owner’s allowed change goes to Approvals. Never over the monthly cap.`,
      input: obj({ campaign_id: str('The campaign'), daily_budget: num('New daily budget in dollars', { minimum: 1, maximum: 100000 }), reason: str('Why') }, ['campaign_id', 'daily_budget', 'reason']),
      endpoint: `POST /ads/${p}/campaigns/:campaign_id/budget`, spends: true,
      guard: (i, ctx) => capGuard(i.daily_budget, ctx, i.campaign_id), needsApproval: budgetNeedsOk,
      example: { campaign_id: 'c1', daily_budget: 35, reason: 'Moving budget to the campaign with the lowest cost per lead' },
    }),
    tool({
      name: `${p}_create_campaign`,
      description: `Build a new ${name} campaign. It is created PAUSED and goes to the owner to approve before it can run.`,
      input: obj({
        type: oneOf(campaignTypes, 'Campaign type'),
        name: str('Campaign name', { maxLength: 120 }),
        daily_budget: num('Daily budget in dollars', { minimum: 1, maximum: 100000 }),
        goal: oneOf(['leads', 'calls', 'bookings', 'website_visits', 'store_visits', 'awareness'], 'What success means'),
        locations: list(str('City, ZIP or radius like "10 miles around [address]"'), 'Where to show ads', { minItems: 1 }),
      }, ['type', 'name', 'daily_budget', 'goal', 'locations']),
      endpoint: `POST /ads/${p}/campaigns`, spends: true, publishes: true,
      guard: (i, ctx) => capGuard(i.daily_budget, ctx), needsApproval: () => true,
      example: { type: campaignTypes[0], name: 'Teeth whitening · November', daily_budget: 20, goal: 'leads', locations: ['10 miles around [address]'] },
    }),
    ...extra,
  ];
}

export const createAd = (p, name, input, example) => tool({
  name: `${p}_create_ad`,
  description: `Write a new ${name} ad in an existing campaign. New ads go to the owner before going live.`,
  input, endpoint: `POST /ads/${p}/campaigns/:campaign_id/ads`, publishes: true,
  needsApproval: (i, ctx) => ctx.settings?.askFirst?.creative !== false,
  example,
});
