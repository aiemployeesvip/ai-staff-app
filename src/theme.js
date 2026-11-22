// Light / dark theme. Dark is the default; the choice is saved per browser.
// The first paint is handled by the inline script in index.html; this keeps React in sync.
export const getTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

export function setTheme(theme) {
  const t = theme === 'light' ? 'light' : 'dark';
  if (t === 'light') document.documentElement.setAttribute('data-theme', 'light');
  else document.documentElement.removeAttribute('data-theme');
  try { localStorage.setItem('theme', t); } catch { /* storage blocked: applies for this session only */ }
  return t;
}

export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');
