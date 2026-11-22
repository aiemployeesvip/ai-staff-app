// Core recruiting tools (not tied to one job site): read applications, check must-haves,
// offer and book interviews, message applicants.
//
// THE AI NEVER REJECTS ANYONE. There is deliberately no "decline" tool, and moving a candidate
// only goes forward or to "review" (a person decides). The backend must enforce this too.
import { platform, tool } from '../../../agent-kit/define.js';
import { int, list, obj, oneOf, str, when } from '../../../agent-kit/schema.js';

const FORWARD_STAGES = ['screening', 'review', 'prime', 'scheduled', 'interviewed'];

export default platform({
  id: 'core', name: 'Recruiting basics', role: 'hr-recruiting',
  connect: ['builtIn'], status: 'ready',
  notes: [
    'Only check the must-haves the owner wrote. Never use or guess age, gender, race, religion, disability, pregnancy, national origin, or anything like them.',
    'Every must-have result needs the exact line from the resume or answer that supports it.',
    '“prime” (meets every must-have) is the only stage that gets interview times automatically.',
  ],
  tools: [
    tool({
      name: 'hr_list_new_applications',
      description: 'List applications that haven’t been screened yet, for one job or all open jobs.',
      input: obj({ job_id: str('Only this job (leave out for all open jobs)') }),
      via: 'internal', endpoint: 'GET /hiring/candidates/new',
      example: { job_id: 'j1' },
    }),
    tool({
      name: 'hr_read_application',
      description: 'Get one applicant’s resume text, screening answers and the job’s must-haves and nice-to-haves.',
      input: obj({ candidate_id: str('The applicant') }, ['candidate_id']),
      via: 'internal', endpoint: 'GET /hiring/candidates/:candidate_id/application',
      example: { candidate_id: 'p5' },
    }),
    tool({
      name: 'hr_save_screening',
      description: 'Save your check of each must-have for an applicant, with evidence quoted from their resume or answers, plus a 1–2 sentence summary. Use "unclear" whenever you are not sure.',
      input: obj({
        candidate_id: str('The applicant'),
        results: list(obj({
          must_have_id: str('Which must-have'),
          result: oneOf(['yes', 'no', 'unclear'], 'Does the application show it?'),
          evidence: str('Exact words from the resume or answer that support this', { minLength: 3, maxLength: 400 }),
        }, ['must_have_id', 'result', 'evidence']), 'One result per must-have', { minItems: 1 }),
        nice_to_have_hits: list(str('A nice-to-have they show'), 'Nice-to-haves they show'),
        summary: str('Short, factual summary for the owner', { maxLength: 400 }),
      }, ['candidate_id', 'results', 'summary']),
      via: 'internal', endpoint: 'POST /hiring/candidates/:candidate_id/screening',
      example: { candidate_id: 'p5', results: [{ must_have_id: 'm1', result: 'yes', evidence: 'Receptionist, Smile Dental 2022–present' }], summary: 'Two years at a dental front desk.' },
    }),
    tool({
      name: 'hr_move_candidate',
      description: 'Move an applicant forward: "prime" if they meet EVERY must-have, "review" if any is "no" or "unclear" (a person decides). You cannot turn anyone down.',
      input: obj({ candidate_id: str('The applicant'), stage: oneOf(FORWARD_STAGES, 'New stage'), reason: str('Why (saved in the audit log)') }, ['candidate_id', 'stage', 'reason']),
      via: 'internal', endpoint: 'POST /hiring/candidates/:candidate_id/stage',
      guard: (i) => (/declin|reject|not.moving/i.test(i.stage) ? 'Only a person can turn an applicant down.' : null),
      example: { candidate_id: 'p5', stage: 'prime', reason: 'Meets all 3 must-haves (see screening).' },
    }),
    tool({
      name: 'hr_find_interview_times',
      description: 'Find open interview times on the interviewer’s calendar for a job.',
      input: obj({ job_id: str('The job'), days_ahead: int('Look this many days ahead', { minimum: 1, maximum: 21 }), how_many: int('How many times to offer', { minimum: 1, maximum: 6 }) }, ['job_id']),
      via: 'internal', endpoint: 'GET /hiring/jobs/:job_id/interview-times',
      example: { job_id: 'j1', days_ahead: 7, how_many: 3 },
    }),
    tool({
      name: 'hr_offer_interview_times',
      description: 'Email/text an applicant a few interview times to pick from. Only for "prime" applicants, or ones a person chose to invite.',
      input: obj({ candidate_id: str('The applicant'), times: list(when('An interview time'), 'Times to offer', { minItems: 1, maxItems: 6 }), note: str('Short friendly note', { maxLength: 600 }) }, ['candidate_id', 'times']),
      via: 'internal', endpoint: 'POST /hiring/candidates/:candidate_id/invite', publishes: true,
      example: { candidate_id: 'p2', times: ['2026-11-12T10:00:00-05:00', '2026-11-12T14:00:00-05:00'], note: 'Thanks for applying! Pick a time that works.' },
    }),
    tool({
      name: 'hr_book_interview',
      description: 'Book the interview time the applicant picked, add it to both calendars and set reminders.',
      input: obj({ candidate_id: str('The applicant'), start: when('The time they picked') }, ['candidate_id', 'start']),
      via: 'internal', endpoint: 'POST /hiring/candidates/:candidate_id/interview',
      example: { candidate_id: 'p2', start: '2026-11-12T10:00:00-05:00' },
    }),
    tool({
      name: 'hr_message_applicant',
      description: 'Send an applicant a short update or answer their question (hours, pay range in the post, next steps). Never promise a job or say they were turned down.',
      input: obj({ candidate_id: str('The applicant'), text: str('Your message', { minLength: 1, maxLength: 1500 }) }, ['candidate_id', 'text']),
      via: 'internal', endpoint: 'POST /hiring/candidates/:candidate_id/messages', publishes: true,
      guard: (i) => (/(not (be )?moving forward|decided to go with|we regret|unfortunately.*(position|role))/i.test(i.text) ? 'Only a person can tell an applicant they were turned down.' : null),
      example: { candidate_id: 'p3', text: 'Thanks for applying! We’ll be in touch about next steps this week.' },
    }),
  ],
});
