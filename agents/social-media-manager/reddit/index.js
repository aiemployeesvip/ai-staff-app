// Reddit (Reddit API, "script" app with the business's own account). Reddit may require API approval.
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, str, url } from '../../../agent-kit/schema.js';
import { replyToComment } from '../_shared.js';

export default platform({
  id: 'reddit', name: 'Reddit', role: 'social-media-manager',
  connect: ['keys'], status: 'own-keys',
  notes: [
    'Every subreddit has its own rules, and most ban self-promotion. Only post where the owner approved the subreddit.',
    'Titles up to 300 characters.',
  ],
  tools: [
    tool({
      name: 'reddit_submit_post',
      description: 'Submit a text or link post to a subreddit the owner approved.',
      input: obj({
        subreddit: str('Subreddit name without r/', { pattern: '^[A-Za-z0-9_]{3,21}$' }),
        title: str('Post title', { minLength: 1, maxLength: 300 }),
        text: str('Body text (for a text post)', { maxLength: 40000 }),
        link: url('Link (for a link post)'),
      }, ['subreddit', 'title']),
      endpoint: 'POST /social/reddit/posts', publishes: true, kind: 'Social post',
      guard: (i, ctx) => (!i.text && !i.link ? 'Add text or a link.'
        : ctx.settings?.allowedSubreddits && !ctx.settings.allowedSubreddits.includes(i.subreddit.toLowerCase()) ? `r/${i.subreddit} isn’t on the owner’s approved list.` : null),
      example: { subreddit: 'smalltown', title: 'Free dental checkups for kids this Saturday', text: '[details]' },
    }),
    replyToComment('reddit', 'Reddit', { maxLength: 10000 }),
  ],
});
