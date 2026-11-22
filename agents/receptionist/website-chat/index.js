// The chat box on the business's website (the "Customer view" page shows what visitors see).
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'webchat', name: 'Website chat', role: 'receptionist',
  connect: ['builtIn'], status: 'ready',
  notes: ['Visitors are told they’re chatting with an AI assistant and can ask for a person any time.'],
  tools: [
    tool({
      name: 'webchat_list_chats',
      description: 'List open website chats and any waiting for an answer.',
      input: obj({ only_waiting: { type: 'boolean', description: 'Only chats waiting for a reply' } }),
      via: 'internal', endpoint: 'GET /chat/website',
      example: { only_waiting: true },
    }),
    tool({
      name: 'webchat_send_reply',
      description: 'Reply to a visitor in a website chat. Use approved answers; offer to book or take a message when unsure.',
      input: obj({ chat_id: str('The chat'), text: str('Your reply', { minLength: 1, maxLength: 1000 }) }, ['chat_id', 'text']),
      via: 'internal', endpoint: 'POST /chat/website/:chat_id', publishes: true,
      example: { chat_id: 'w_1', text: 'Yes, we have openings Thursday at 10 and 2. Want me to book one?' },
    }),
  ],
});
