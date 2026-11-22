// TikTok. Browser agent for now: TikTok only lets reviewed apps post publicly (Content Posting API audit).
import { platform, tool } from '../../../agent-kit/define.js';
import { obj, oneOf, str, url } from '../../../agent-kit/schema.js';
import { listComments, replyToComment } from '../_shared.js';

export default platform({
  id: 'tiktok', name: 'TikTok', role: 'social-media-manager', browserSite: 'tiktok',
  connect: ['browser', 'oneClick'], status: 'browser-only',
  notes: [
    'Until TikTok approves our app, every action runs through the browser agent on the owner’s computer.',
    'Videos only. Captions up to 2,200 characters.',
    'Switch these tools to via: "api" once ONE_CLICK_READY.tiktok is true (src/config.js).',
  ],
  tools: [
    tool({
      name: 'tiktok_post_video',
      description: 'Post a video to the business’s TikTok with a caption.',
      input: obj({
        video_url: url('The MP4 video to post (9:16 vertical works best)'),
        caption: str('Caption with hashtags', { maxLength: 2200 }),
        who_can_view: oneOf(['everyone', 'followers', 'only_me'], 'Who can see it'),
      }, ['video_url', 'caption']),
      via: 'browser', publishes: true, kind: 'Social post',
      example: { video_url: 'https://example.com/tour.mp4', caption: 'Come see our new office! #smalltown #dentist', who_can_view: 'everyone' },
    }),
    listComments('tiktok', 'TikTok', { via: 'browser' }),
    replyToComment('tiktok', 'TikTok', { maxLength: 150, via: 'browser' }),
  ],
});
