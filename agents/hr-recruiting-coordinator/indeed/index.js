// Indeed. Its posting APIs are partner-only, so:
//   1) best: through connected hiring software (hiring-software folder), which syncs to Indeed;
//   2) otherwise: Indeed's free employer posting, done by the browser agent.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'indeed', name: 'Indeed', role: 'hr-recruiting', browserSite: 'indeed',
  connect: ['hiringSoftware', 'browser'], status: 'via-hiring-software',
  notes: [
    'If hiring software is connected, DON’T also post here by browser: duplicate listings get removed.',
    'Free posts get less visibility than sponsored ones. Sponsoring spends money and is never done by the AI.',
  ],
  tools: [
    tool({
      name: 'indeed_post_job',
      description: 'Post an approved job on Indeed as a free listing (only when no hiring software is connected).',
      input: obj({ job_id: str('The approved job on the careers page') }, ['job_id']),
      via: 'browser', publishes: true, kind: 'Job post',
      guard: (i, ctx) => (ctx.settings?.hiringSoftwareConnected ? 'Hiring software already sends this job to Indeed.' : null),
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'indeed_collect_applicants',
      description: 'Bring new Indeed applicants (resume + answers) into the app so they get screened like everyone else.',
      input: obj({ job_id: str('The job') }, ['job_id']),
      via: 'browser', kind: 'Read applicants',
      example: { job_id: 'j1' },
    }),
  ],
});
