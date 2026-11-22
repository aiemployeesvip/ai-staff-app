// Calendar tools (Google Calendar, Outlook Calendar). Used by the Receptionist, Executive Assistant and SDR.
// ctx.settings: { hours: { start: 8, end: 17 }, days: ['Mon'..'Fri'], allowAfterHours: false }
import { tool } from './define.js';
import { int, list, obj, str, when } from './schema.js';

const TIME = when('Start time');

/** Booking outside business hours/days goes to the owner (e.g. the VIP after-hours rule). */
function outsideHours(start, ctx) {
  const s = ctx.settings || {};
  if (!s.hours || s.allowAfterHours) return false;
  const d = new Date(start);
  const day = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: s.timeZone || undefined });
  const hour = Number(d.toLocaleString('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: s.timeZone || undefined }));
  return (s.days && !s.days.includes(day)) || hour < s.hours.start || hour >= s.hours.end;
}

export function calendarTools(p, name) {
  const base = `/calendar/${p}`;
  return [
    tool({
      name: `${p}_find_open_times`,
      description: `Find open times on ${name} for a meeting or appointment of a given length, within business hours.`,
      input: obj({ calendar: str('Whose calendar (person or room), e.g. "Dr. Lee" or "front desk"'), minutes: int('Length in minutes', { minimum: 5, maximum: 480 }), days_ahead: int('Look this many days ahead', { minimum: 1, maximum: 60 }), how_many: int('How many options', { minimum: 1, maximum: 10 }) }, ['calendar', 'minutes']),
      endpoint: `GET ${base}/open-times`,
      example: { calendar: 'Dr. Lee', minutes: 30, days_ahead: 7, how_many: 3 },
    }),
    tool({
      name: `${p}_list_events`,
      description: `List what’s on ${name} for a day or a range, to answer “what’s my day look like?” or check for conflicts.`,
      input: obj({ calendar: str('Whose calendar'), from: when('From'), to: when('To') }, ['calendar', 'from', 'to']),
      endpoint: `GET ${base}/events`,
      example: { calendar: 'front desk', from: '2026-11-11T08:00:00-05:00', to: '2026-11-11T18:00:00-05:00' },
    }),
    tool({
      name: `${p}_book_event`,
      description: `Book an appointment or meeting on ${name} and send the invite. Outside business hours goes to the owner first.`,
      input: obj({
        calendar: str('Whose calendar'), title: str('What it is', { minLength: 2, maxLength: 120 }), start: TIME,
        minutes: int('Length in minutes', { minimum: 5, maximum: 480 }),
        guests: list(str('Guest email address', { pattern: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$' }), 'People to invite', { maxItems: 20 }),
        notes: str('Notes on the event (no private health or payment details)', { maxLength: 1000 }),
      }, ['calendar', 'title', 'start', 'minutes']),
      endpoint: `POST ${base}/events`, publishes: true,
      needsApproval: (i, ctx) => outsideHours(i.start, ctx) || !!ctx.settings?.askFirst,
      example: { calendar: 'Dr. Lee', title: 'New client consult: Dana Ruiz', start: '2026-11-12T10:00:00-05:00', minutes: 30, guests: ['dana@example.com'] },
    }),
    tool({
      name: `${p}_move_event`,
      description: `Move an existing ${name} event to a new time and tell the guests.`,
      input: obj({ event_id: str('The event (from list_events)'), start: TIME, reason: str('Why (saved in the audit log)') }, ['event_id', 'start']),
      endpoint: `POST ${base}/events/:event_id/move`, publishes: true,
      needsApproval: (i, ctx) => outsideHours(i.start, ctx) || !!ctx.settings?.askFirst,
      example: { event_id: 'ev_123', start: '2026-11-14T14:00:00-05:00', reason: 'Client asked to reschedule' },
    }),
    tool({
      name: `${p}_cancel_event`,
      description: `Cancel a ${name} event and tell the guests. Only when the person asked to cancel.`,
      input: obj({ event_id: str('The event'), reason: str('Why (saved in the audit log)') }, ['event_id', 'reason']),
      endpoint: `POST ${base}/events/:event_id/cancel`, publishes: true,
      example: { event_id: 'ev_123', reason: 'Client cancelled by phone' },
    }),
  ];
}
