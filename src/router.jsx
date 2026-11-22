// Tiny hash router: URLs look like  #/team  or  #/member/theo
// (No extra library needed. Swap for react-router later if you want.)

import { useEffect, useState } from 'react';

function parse() {
  const hash = (typeof window !== 'undefined' && window.location.hash) || '#/member/zoe';
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  return { page: parts[0] || 'team', param: parts[1] || null, query: new URLSearchParams(query) };
}

export function useRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => { setRoute(parse()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    setRoute(parse());   // catch a redirect that happened before we started listening (was leaving a blank page)
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export const href = (page, param, query) =>
  `#/${page}${param ? '/' + param : ''}${query ? '?' + new URLSearchParams(query) : ''}`;

export function Link({ to, param, query, children, ...rest }) {
  return <a href={href(to, param, query)} {...rest}>{children}</a>;
}
