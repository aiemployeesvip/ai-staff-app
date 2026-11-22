// Hiring software (applicant tracking systems). Each business connects its own with an API key.
// They are the approved partners that post to Indeed, LinkedIn, ZipRecruiter, Glassdoor and more.
// One set of tools; the backend translates to whichever provider the business uses.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, oneOf, str, when } from '../../../agent-kit/schema.js';

export const PROVIDERS = [
  { id: 'workable', name: 'Workable', docs: 'https://workable.readme.io/', auth: 'Access token + subdomain' },
  { id: 'bamboohr', name: 'BambooHR', docs: 'https://documentation.bamboohr.com/', auth: 'API key + subdomain' },
  { id: 'jazzhr', name: 'JazzHR', docs: 'https://www.resumatorapi.com/', auth: 'API key' },
  { id: 'breezy', name: 'Breezy HR', docs: 'https://developer.breezy.hr/', auth: 'Login → access token' },
  { id: 'greenhouse', name: 'Greenhouse', docs: 'https://developers.greenhouse.io/harvest.html', auth: 'Harvest API key' },
  { id: 'lever', name: 'Lever', docs: 'https://hire.lever.co/developer/documentation', auth: 'API key' },
];

export default platform({
  id: 'ats', name: 'Hiring software', role: 'hr-recruiting',
  connect: ['keys'], status: 'ready', providers: PROVIDERS,
  notes: [
    'Each provider names its stages differently; the backend maps ours (review, prime, scheduled, interviewed) to theirs.',
    'Never move anyone to a rejected/archived stage. Only a person does that.',
  ],
  tools: [
    tool({
      name: 'ats_sync_job',
      description: 'Create or update the approved job in the hiring software and turn on its free job boards (Indeed, LinkedIn, ZipRecruiter, Glassdoor…).',
      input: obj({ job_id: str('The approved job') }, ['job_id']),
      endpoint: 'POST /hiring/ats/jobs/:job_id/sync', publishes: true, kind: 'Job post',
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'ats_job_board_status',
      description: 'See which job boards the job is live on, through the hiring software.',
      input: obj({ job_id: str('The job') }, ['job_id']),
      endpoint: 'GET /hiring/ats/jobs/:job_id/boards',
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'ats_import_applicants',
      description: 'Bring new applicants (from every board) into the app so they get screened.',
      input: obj({ job_id: str('The job'), since: when('Only applicants since this time') }, ['job_id']),
      endpoint: 'POST /hiring/ats/jobs/:job_id/import',
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'ats_update_stage',
      description: 'Mirror an applicant’s stage in the hiring software (forward stages only).',
      input: obj({ candidate_id: str('The applicant'), stage: oneOf(['review', 'prime', 'scheduled', 'interviewed'], 'Our stage') }, ['candidate_id', 'stage']),
      endpoint: 'POST /hiring/ats/candidates/:candidate_id/stage',
      example: { candidate_id: 'p1', stage: 'scheduled' },
    }),
    tool({
      name: 'ats_add_note',
      description: 'Add the screening summary (with evidence) as a note on the applicant in the hiring software.',
      input: obj({ candidate_id: str('The applicant'), note: str('The note', { minLength: 1, maxLength: 4000 }) }, ['candidate_id', 'note']),
      endpoint: 'POST /hiring/ats/candidates/:candidate_id/notes',
      example: { candidate_id: 'p1', note: 'Meets all must-haves: 3 yrs dental front desk (resume), weekdays OK (answer).' },
    }),
  ],
});
