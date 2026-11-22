// Glassdoor. Job listings come from Indeed/hiring software; employer review replies need the browser agent.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'glassdoor', name: 'Glassdoor', role: 'hr-recruiting', browserSite: 'glassdoor',
  connect: ['hiringSoftware', 'browser'], status: 'via-hiring-software',
  notes: [
    'Add a "glassdoor" site to src/data/browserAgent.js before the review tools can run.',
    'Never ask employees to write or change reviews (against Glassdoor rules).',
  ],
  tools: [
    tool({
      name: 'glassdoor_listing_status',
      description: 'Check whether a job is live on Glassdoor (as reported by the hiring software).',
      input: obj({ job_id: str('The job') }, ['job_id']),
      endpoint: 'GET /hiring/jobs/:job_id/boards/glassdoor',
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'glassdoor_reply_to_review',
      description: 'Post the owner-approved employer reply to a Glassdoor review.',
      input: obj({ review_id: str('The review'), text: str('The reply', { minLength: 1, maxLength: 1500 }) }, ['review_id', 'text']),
      via: 'browser', publishes: true, kind: 'Review reply',
      example: { review_id: 'g_5', text: 'Thank you for sharing your experience. We’ve taken your feedback to heart.' },
    }),
  ],
});
