// TextNow: your existing TextNow watcher / bot (textnow_watcher.py) drives the TextNow website.
// It sends each event to TEXTNOW_WEBHOOK; point that at the backend to bring texts and calls in here.
import { platform } from '../../../agent-kit/define.js';
import { textTools } from '../../../agent-kit/texting.js';

export default platform({
  id: 'textnow', name: 'TextNow', role: 'receptionist', browserSite: 'textnow',
  connect: ['browser'], status: 'browser-only',
  notes: [
    'TextNow has no API. Your watcher reads and types into the TextNow page in Chrome (remote debugging port 9222).',
    'TextNow’s terms are for personal use. For a real business line, Twilio is the safer choice.',
    'Add a "textnow" site to src/data/browserAgent.js before these tools can run through the browser agent.',
  ],
  tools: textTools('textnow', 'TextNow', { via: 'browser', site: 'textnow' }),
});
