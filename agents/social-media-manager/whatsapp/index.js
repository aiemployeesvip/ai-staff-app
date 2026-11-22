// WhatsApp Business (Cloud API). Own Meta app works now.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, str } from '../../../agent-kit/schema.js';
import { listMessages, sendMessage } from '../_shared.js';

export default platform({
  id: 'whatsapp', name: 'WhatsApp Business', role: 'social-media-manager',
  connect: ['keys', 'oneClick'], status: 'own-keys',
  notes: [
    'Free-form replies only within 24 hours of the customer’s last message.',
    'After 24 hours, only Meta-approved message templates can be sent (and they may cost money).',
    'Never message people who haven’t messaged the business or opted in.',
  ],
  tools: [
    listMessages('whatsapp', 'WhatsApp'),
    sendMessage('whatsapp', 'WhatsApp', { maxLength: 4096, window24h: true }),
    tool({
      name: 'whatsapp_send_template',
      description: 'Send a pre-approved WhatsApp template (for example an appointment reminder) to a customer who opted in. Use only when the 24-hour window has closed.',
      input: obj({
        to: str('Customer phone number in international format', { pattern: '^\\+[1-9][0-9]{7,14}$' }),
        template: str('Approved template name'),
        values: list(str('A value for the template'), 'Values that fill the template, in order'),
      }, ['to', 'template']),
      endpoint: 'POST /social/whatsapp/templates/send', publishes: true, spends: true, kind: 'Template message',
      example: { to: '+15555550123', template: 'appointment_reminder', values: ['Dana', 'Friday 9:30 AM'] },
    }),
  ],
});
