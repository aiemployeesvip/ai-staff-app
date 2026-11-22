// Outlook Calendar: book, move and cancel appointments within business hours.
import { platform } from '../../../agent-kit/define.js';
import { calendarTools } from '../../../agent-kit/calendar.js';

export default platform({
  id: 'outlookcal', name: 'Outlook Calendar', role: 'receptionist',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: ['Bookings outside business hours (the VIP rule) go to the owner first.', 'Read service lengths from the price list so slots are the right size.'],
  tools: calendarTools('outlookcal', 'Outlook Calendar'),
});
