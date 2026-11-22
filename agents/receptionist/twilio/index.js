// Twilio: the business phone number for calls and texts. The business's own Twilio account works now.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';
import { textTools } from '../../../agent-kit/texting.js';

export default platform({
  id: 'twilio', name: 'Phone & texts (Twilio)', role: 'receptionist',
  connect: ['keys'], status: 'own-keys',
  notes: [
    'Voice answering streams the call to Bonsai and a voice model (like your TextNow call bot). Tell callers they are talking to an AI.',
    'US business texting needs A2P 10DLC registration in Twilio, or carriers block the messages.',
    'Recording calls needs consent in many states. Announce it if recording is on.',
  ],
  tools: [
    ...textTools('twilio', 'Twilio'),
    tool({
      name: 'twilio_transfer_call',
      description: 'Transfer the live call to a person’s phone (e.g. the office manager).',
      input: obj({ call_id: str('The live call'), to_person: str('Who to transfer to') }, ['call_id', 'to_person']),
      endpoint: 'POST /phone/twilio/calls/:call_id/transfer',
      example: { call_id: 'CA123', to_person: 'Dana' },
    }),
    tool({
      name: 'twilio_call_summary',
      description: 'Get the transcript and summary of a finished call, to log it or take a message.',
      input: obj({ call_id: str('The call') }, ['call_id']),
      endpoint: 'GET /phone/twilio/calls/:call_id',
      example: { call_id: 'CA123' },
    }),
  ],
});
