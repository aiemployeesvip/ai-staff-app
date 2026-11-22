// Facebook Groups. Meta removed the Groups posting API in 2024, so browser agent only.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str, url } from '../../../agent-kit/schema.js';
import { replyToComment } from '../_shared.js';

export default platform({
  id: 'fbgroups', name: 'Facebook groups', role: 'social-media-manager', browserSite: 'fbgroups',
  connect: ['browser'], status: 'browser-only',
  notes: [
    'Only groups the owner belongs to and approved. Read each group’s rules: many ban ads.',
    'Facebook limits accounts that post the same thing to many groups. Post to a few groups a day at most.',
  ],
  tools: [
    tool({
      name: 'fbgroups_post_in_group',
      description: 'Post in one Facebook group the owner belongs to and approved.',
      input: obj({ group: str('The group’s exact name or link'), text: str('The post', { minLength: 1, maxLength: 63206 }), photo_url: url('Optional photo') }, ['group', 'text']),
      via: 'browser', publishes: true, kind: 'Group post',
      guard: (i, ctx) => (ctx.settings?.allowedGroups && !ctx.settings.allowedGroups.includes(i.group) ? `“${i.group}” isn’t on the owner’s approved list of groups.` : null),
      example: { group: '[City] Community Board', text: 'Free kids’ dental checkups this Saturday 9–12 at [address]!' },
    }),
    replyToComment('fbgroups', 'Facebook group', { via: 'browser', maxLength: 8000 }),
  ],
});
