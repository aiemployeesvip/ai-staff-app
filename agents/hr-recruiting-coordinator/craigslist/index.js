// Craigslist. No API, and its terms ban automated posting: browser agent with owner approval only.
import { platform, tool } from '../../../agent-kit/define.js';
import { num, obj, str } from '../../../agent-kit/schema.js';

const capCheck = (i, ctx) => {
  const cap = ctx.settings?.maxCost;
  if (i.max_fee == null) return 'Set max_fee (job posts cost money in most cities).';
  if (cap != null && i.max_fee > cap) return `The fee limit $${i.max_fee} is above what the owner approved ($${cap}).`;
  return null;
};

export default platform({
  id: 'craigslist', name: 'Craigslist', role: 'hr-recruiting', browserSite: 'craigslist',
  connect: ['browser'], status: 'browser-only',
  notes: [
    'Job posts usually cost a fee that depends on the city. The agent stops at checkout above the approved amount.',
    'Craigslist often asks for a phone code; that always goes to the owner.',
    'Applicants are sent to the careers page link, so they get screened like everyone else.',
  ],
  tools: [
    tool({
      name: 'craigslist_post_job',
      description: 'Post an approved job on Craigslist in the right city and category.',
      input: obj({
        job_id: str('The approved job'),
        city: str('Craigslist city/area, e.g. "boston"'),
        category: str('Jobs category, e.g. "admin / office"'),
        max_fee: num('Most the owner approved paying, in dollars', { minimum: 0, maximum: 200 }),
      }, ['job_id', 'city', 'category', 'max_fee']),
      via: 'browser', publishes: true, spends: true, kind: 'Job post', guard: capCheck,
      example: { job_id: 'j1', city: 'boston', category: 'admin / office', max_fee: 35 },
    }),
    tool({
      name: 'craigslist_remove_post',
      description: 'Delete a Craigslist job post when the job is filled or closed.',
      input: obj({ job_id: str('The job whose Craigslist post to remove') }, ['job_id']),
      via: 'browser', kind: 'Remove post',
      example: { job_id: 'j1' },
    }),
  ],
});
