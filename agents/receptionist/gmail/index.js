// Gmail / Google Workspace inbox. LIVE: these tools match the real endpoints in server/index.js.
// Connect on the Email page with a Google app password. Bonsai drafts; a person approves every send.
import { platform } from '../../../agent-kit/define.js';
import { inboxTools } from '../../../agent-kit/email.js';

export default platform({
  id: 'gmail', name: 'Gmail', role: 'receptionist',
  connect: ['keys'], status: 'live',
  notes: [
    'Live today through IMAP/SMTP with an app password (Email page).',
    'One-click “Sign in with Google” needs Google’s app verification first (docs/platform-approvals.md).',
  ],
  tools: inboxTools('gmail', 'Gmail'),
});
