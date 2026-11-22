// The business's own careers page (hosted by us). Always on. Feeds Google for Jobs and Indeed's crawler.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, oneOf, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'careers', name: 'Careers page', role: 'hr-recruiting',
  connect: ['builtIn'], status: 'ready',
  notes: ['Every job page includes Google’s JobPosting structured data (see google-jobs).', 'Many states require a pay range in the post; publishing refuses without one.'],
  tools: [
    tool({
      name: 'careers_publish_job',
      description: 'Publish a job on the careers page (this also sends it to Google and to connected hiring software). Only jobs the owner approved.',
      input: obj({
        title: str('Job title', { minLength: 2, maxLength: 120 }),
        type: oneOf(['Full-time', 'Part-time', 'Contract', 'Temporary', 'Internship'], 'Employment type'),
        location: str('City, State or Remote'),
        pay: str('Pay range, e.g. $19–$23 / hour'),
        description: str('The job description', { minLength: 50, maxLength: 10000 }),
        must_haves: list(str('A requirement'), 'Must-haves', { minItems: 1, maxItems: 10 }),
        nice_to_haves: list(str('A plus'), 'Nice-to-haves', { maxItems: 10 }),
      }, ['title', 'type', 'location', 'pay', 'description', 'must_haves']),
      via: 'internal', endpoint: 'POST /hiring/jobs', publishes: true, kind: 'Job post',
      guard: (i) => (!/\d/.test(i.pay) ? 'Add a real pay range (numbers).' : null),
      example: { title: 'Front Desk Coordinator', type: 'Full-time', location: '[City, State]', pay: '$19–$23 / hour', description: 'We’re looking for a friendly, organized Front Desk Coordinator to greet patients and manage the schedule.', must_haves: ['1+ year front desk experience'] },
    }),
    tool({
      name: 'careers_close_job',
      description: 'Close a filled job: removes it from the careers page, Google and connected hiring software.',
      input: obj({ job_id: str('The job'), reason: str('Why (saved in the audit log)') }, ['job_id']),
      via: 'internal', endpoint: 'POST /hiring/jobs/:job_id/close',
      example: { job_id: 'j1', reason: 'Filled' },
    }),
  ],
});
