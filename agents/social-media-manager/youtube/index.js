// YouTube (YouTube Data API v3). Own Google Cloud keys work now; uploads stay private until Google audits the project.
import { platform, tool } from '../../../agent-kit/define.js';
import { list, obj, oneOf, str, url, when } from '../../../agent-kit/schema.js';
import { getStats, listComments, replyToComment } from '../_shared.js';

export default platform({
  id: 'youtube', name: 'YouTube', role: 'social-media-manager',
  connect: ['oneClick', 'keys'], status: 'own-keys',
  notes: [
    'Uploads from an unaudited Google project are forced to private. Comments and stats work right away.',
    'Titles up to 100 characters, descriptions up to 5,000.',
    'Uploads use a lot of daily API quota. Keep it to a few a day.',
  ],
  tools: [
    tool({
      name: 'youtube_upload_video',
      description: 'Upload a video (or a Short, if vertical and under 3 minutes) to the business’s YouTube channel.',
      input: obj({
        video_url: url('The video file to upload'),
        title: str('Video title', { minLength: 1, maxLength: 100 }),
        description: str('Video description', { maxLength: 5000 }),
        tags: list(str('A search tag'), 'Search tags', { maxItems: 30 }),
        privacy: oneOf(['public', 'unlisted', 'private'], 'Who can see it'),
        publish_at: when('Go public at this time (needs privacy = private)'),
      }, ['video_url', 'title', 'privacy']),
      endpoint: 'POST /social/youtube/videos', publishes: true, kind: 'Video upload',
      guard: (i) => (i.publish_at && i.privacy !== 'private' ? 'To schedule, upload as private with publish_at.' : null),
      example: { video_url: 'https://example.com/tips.mp4', title: '3 tips for whiter teeth at home', privacy: 'public', tags: ['dental tips'] },
    }),
    listComments('youtube', 'YouTube'),
    replyToComment('youtube', 'YouTube', { maxLength: 10000 }),
    getStats('youtube', 'YouTube channel'),
  ],
});
