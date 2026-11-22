// Outlook / Microsoft 365 inbox. Same tools as Gmail; the live server reaches Outlook through IMAP if the
// account allows it. One-click Microsoft sign-in isn't built in the server yet.
import { platform } from '../../../agent-kit/define.js';
import { inboxTools } from '../../../agent-kit/email.js';

export default platform({
  id: 'outlook', name: 'Outlook Mail', role: 'receptionist',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: ['Many Microsoft 365 business accounts have IMAP turned off; then it needs Microsoft sign-in (Graph API), which isn’t built yet.'],
  tools: inboxTools('outlook', 'Outlook'),
});
