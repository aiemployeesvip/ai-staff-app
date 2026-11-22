// Google for Jobs: free. Google reads JobPosting structured data on the careers page,
// and the Indexing API (allowed for job pages) tells Google right away when a job opens or closes.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, oneOf, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'googlejobs', name: 'Google for Jobs', role: 'hr-recruiting',
  connect: ['builtIn'], status: 'ready',
  notes: [
    'Needs a Google Cloud service account added as an owner of the careers site in Search Console.',
    'Expired jobs must be removed quickly. Google penalizes stale listings.',
  ],
  tools: [
    tool({
      name: 'google_jobs_notify',
      description: 'Tell Google a job page was published/updated or removed, so search results update within hours instead of days.',
      input: obj({ job_id: str('The job'), change: oneOf(['updated', 'removed'], 'What happened') }, ['job_id', 'change']),
      via: 'internal', endpoint: 'POST /hiring/jobs/:job_id/google-indexing',
      example: { job_id: 'j1', change: 'updated' },
    }),
    tool({
      name: 'google_jobs_check_listing',
      description: 'Check that a job page’s Google job data is complete and valid (title, description, date posted, valid through, location, pay, employer).',
      input: obj({ job_id: str('The job') }, ['job_id']),
      via: 'internal', endpoint: 'GET /hiring/jobs/:job_id/structured-data-check',
      example: { job_id: 'j1' },
    }),
  ],
});
