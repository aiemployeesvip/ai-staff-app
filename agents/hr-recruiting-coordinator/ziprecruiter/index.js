// ZipRecruiter. Partner-only: jobs get there through connected hiring software.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'ziprecruiter', name: 'ZipRecruiter', role: 'hr-recruiting',
  connect: ['hiringSoftware'], status: 'via-hiring-software',
  notes: ['No direct posting. Turn ZipRecruiter on inside the hiring software’s job board settings.'],
  tools: [
    tool({
      name: 'ziprecruiter_listing_status',
      description: 'Check whether a job is live on ZipRecruiter (as reported by the hiring software).',
      input: obj({ job_id: str('The job') }, ['job_id']),
      endpoint: 'GET /hiring/jobs/:job_id/boards/ziprecruiter',
      example: { job_id: 'j1' },
    }),
  ],
});
