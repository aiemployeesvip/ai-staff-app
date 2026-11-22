// LinkedIn Jobs. Posting API is partner-only: via hiring software, or a free job post by the browser agent.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'linkedinjobs', name: 'LinkedIn Jobs', role: 'hr-recruiting', browserSite: 'linkedin',
  connect: ['hiringSoftware', 'browser'], status: 'via-hiring-software',
  notes: ['LinkedIn limits free job posts and is strict about automation.', 'Promoting a job spends money and is never done by the AI.'],
  tools: [
    tool({
      name: 'linkedin_post_job',
      description: 'Post an approved job on LinkedIn as a free job post from the company Page (only when hiring software doesn’t already).',
      input: obj({ job_id: str('The approved job') }, ['job_id']),
      via: 'browser', publishes: true, kind: 'Job post',
      guard: (i, ctx) => (ctx.settings?.hiringSoftwareConnected ? 'Hiring software already sends this job to LinkedIn.' : null),
      example: { job_id: 'j1' },
    }),
  ],
});
