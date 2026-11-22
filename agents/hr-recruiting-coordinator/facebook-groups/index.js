// Local Facebook job groups. Browser agent only (no Groups API).
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str } from '../../../agent-kit/schema.js';

export default platform({
  id: 'fbgroups', name: 'Facebook job groups', role: 'hr-recruiting', browserSite: 'fbgroups',
  connect: ['browser'], status: 'browser-only',
  notes: ['Only groups the owner belongs to and approved. Many groups only allow job posts on certain days.'],
  tools: [
    tool({
      name: 'hr_fbgroups_post_job',
      description: 'Post an approved job in one approved local Facebook jobs group, linking to the careers page.',
      input: obj({ job_id: str('The approved job'), group: str('The group’s exact name or link') }, ['job_id', 'group']),
      via: 'browser', publishes: true, kind: 'Job post',
      guard: (i, ctx) => (ctx.settings?.allowedGroups && !ctx.settings.allowedGroups.includes(i.group) ? `“${i.group}” isn’t on the owner’s approved list.` : null),
      example: { job_id: 'j1', group: '[City] Jobs' },
    }),
  ],
});
