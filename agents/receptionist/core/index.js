// Front-desk basics: answer common questions from the knowledge base, take messages, hand off to a person.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, oneOf, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'core', name: 'Front desk basics', role: 'receptionist',
  connect: ['builtIn'], status: 'ready',
  notes: [
    'Only answer from the knowledge base. If the answer isn’t there, take a message instead of guessing.',
    'Never give medical, legal or price advice beyond what the knowledge base says.',
  ],
  tools: [
    tool({
      name: 'front_answer_from_knowledge',
      description: 'Look up the business’s approved answer to a question (hours, location, services, prices, policies). Returns nothing if there isn’t one.',
      input: obj({ question: str('The caller’s question, in their words', { minLength: 3, maxLength: 500 }) }, ['question']),
      via: 'internal', endpoint: 'GET /knowledge/answer',
      example: { question: 'Are you open on Saturdays?' },
    }),
    tool({
      name: 'front_take_message',
      description: 'Take a message for someone on the team and send it to them right away (text or email, their choice).',
      input: obj({
        for_person: str('Who it’s for, e.g. "Dana" or "billing"'), from_name: str('Caller’s name'), from_contact: str('Their phone or email'),
        message: str('The message, in plain words', { minLength: 3, maxLength: 1000 }), urgency: oneOf(['normal', 'urgent'], 'How urgent'),
      }, ['for_person', 'message']),
      via: 'internal', endpoint: 'POST /front/messages',
      example: { for_person: 'Dana', from_name: 'Marcus Lee', from_contact: '+15555550123', message: 'Question about his last invoice. Please call back after 3.', urgency: 'normal' },
    }),
    tool({
      name: 'front_hand_to_person',
      description: 'Pass the caller or chat to a person now (upset caller, emergency, anything outside your duties). Gives them the full story.',
      input: obj({ to: str('Who to hand to'), reason: str('Why, in one line'), summary: str('What the person needs to know', { maxLength: 1000 }) }, ['to', 'reason']),
      via: 'internal', endpoint: 'POST /front/handoffs',
      example: { to: 'Dana', reason: 'Upset about a bill', summary: 'Marcus says he was charged twice in October.' },
    }),
  ],
});
