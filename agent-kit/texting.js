// Text message tools (Twilio, TextNow). Used by the Receptionist.
// ctx.settings: { optedOut: ['+15555550123'], quietHours: { start: 21, end: 8 } }
import { tool } from './define.js';
import { obj, str } from './schema.js';

const PHONE = { type: 'string', description: 'Phone number, international format (+15555550123)', pattern: '^\\+[1-9][0-9]{7,14}$' };

export function textTools(p, name, { via = 'api', site } = {}) {
  const v = via === 'browser' ? { via: 'browser', site: site || p } : {};
  return [
    tool({
      name: `${p}_list_texts`,
      description: `List recent text conversations on the business’s ${name} number, newest first.`,
      input: obj({ only_unanswered: { type: 'boolean', description: 'Only conversations waiting for a reply' } }),
      endpoint: `GET /phone/${p}/texts`, ...v, kind: 'Read texts',
      example: { only_unanswered: true },
    }),
    tool({
      name: `${p}_send_text`,
      description: `Text someone from the business’s ${name} number. Only people who texted or called first, or opted in; never during quiet hours; never anyone who texted STOP.`,
      input: obj({ to: PHONE, text: str('The message (keep it short)', { minLength: 1, maxLength: 640 }) }, ['to', 'text']),
      endpoint: `POST /phone/${p}/texts`, ...v, kind: 'Text message', publishes: true,
      guard: (i, ctx) => {
        const s = ctx.settings || {};
        if ((s.optedOut || []).includes(i.to)) return `${i.to} texted STOP. Don’t text them.`;
        if (s.quietHours) {
          const h = (ctx.now ? new Date(ctx.now) : new Date()).getHours(), { start, end } = s.quietHours;
          if (start > end ? (h >= start || h < end) : (h >= start && h < end)) return 'It’s quiet hours. Queue it for the morning instead.';
        }
        return null;
      },
      example: { to: '+15555550123', text: 'Hi Dana, this is Ava from [Business name]. You’re confirmed for Thursday at 10 AM. Reply C to confirm or R to reschedule.' },
    }),
  ];
}
