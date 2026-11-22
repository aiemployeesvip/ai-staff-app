// Red banner shown while TextNow wants a CAPTCHA: texting (forwards, replies, Morgan's answers) is
// paused and held until a person does the check in the TextNow window. The watcher resends after.
import { useEffect, useState } from 'react';
import { getTextnowStatus } from '../api/client.js';

export default function TextnowBanner() {
  const [st, setSt] = useState(null);
  useEffect(() => {
    let live = true;
    const tick = () => getTextnowStatus().then((s) => live && setSt(s)).catch(() => {});
    tick();
    const t = setInterval(tick, 15_000);
    return () => { live = false; clearInterval(t); };
  }, []);
  if (!st?.captcha) return null;
  return (
    <div role="alert" style={{ margin: '0 0 16px', padding: '12px 16px', borderRadius: 10, background: 'var(--danger-soft, #fde8e8)', color: 'var(--danger-ink, #9b1c1c)', fontSize: 14, lineHeight: 1.45 }}>
      <strong>Texting is paused: TextNow wants you to prove you're human.</strong>{' '}
      Open the TextNow window and do the press-and-hold check.
      {st.held ? ` ${st.held} text${st.held === 1 ? ' is' : 's are'} waiting and will send automatically once it's done.` : ' Texts will send automatically once it\'s done.'}
    </div>
  );
}
