// OBSERVER: what's on the page right now, as compact JSON.
//
// settle(page)  -- waits until the DOM has been quiet for ~300ms (MutationObserver), capped.
// observe(page) -- settle, then list every clickable/typeable element (also inside shadow DOM)
//                  as { i, r, n, x, y, w, h, v?, d? }:
//                  i = id the executor uses, r = role, n = name, x/y/w/h = box in page pixels,
//                  v = current text in a text field, d = disabled.
//                  The elements are kept in window.__agentEls so the executor can act on them by id.
// forBrain(snap) -- the same thing as short text lines, small enough for Bonsai's context.

export async function settle(page, { quietMs = 250, maxMs = 5000 } = {}) {
  try {
    await page.evaluate(({ quietMs, maxMs }) => new Promise((resolve) => {
      let timer = null;
      const finish = () => { try { obs.disconnect(); } catch { /* */ } resolve(); };
      const obs = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(finish, quietMs); });
      obs.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
      timer = setTimeout(finish, quietMs);
      setTimeout(finish, maxMs);
    }), { quietMs, maxMs });
  } catch { /* page navigated mid-wait: fine, the next observe will settle again */ }
}

// Runs inside the page.
function snapshotInPage({ max }) {
  const SEL = [
    'a[href]', 'button', 'input:not([type=hidden])', 'textarea', 'select', 'summary',
    '[role=button]', '[role=link]', '[role=textbox]', '[role=searchbox]', '[role=combobox]',
    '[role=menuitem]', '[role=menuitemradio]', '[role=menuitemcheckbox]', '[role=tab]',
    '[role=checkbox]', '[role=radio]', '[role=option]', '[role=switch]',
    '[contenteditable=""]', '[contenteditable=true]', '[tabindex]:not([tabindex="-1"])',
  ].join(',');
  const vw = innerWidth, vh = innerHeight;

  const found = [];
  const seen = new Set();
  (function walk(root) {
    let list = [];
    try { list = root.querySelectorAll(SEL); } catch { /* */ }
    for (const el of list) if (!seen.has(el)) { seen.add(el); found.push(el); }
    let all = [];
    try { all = root.querySelectorAll('*'); } catch { /* */ }
    for (const e of all) if (e.shadowRoot) walk(e.shadowRoot);
  })(document);

  const roleOf = (el) => {
    const r = el.getAttribute('role'); if (r) return r;
    const t = el.tagName.toLowerCase();
    if (t === 'a') return 'link';
    if (t === 'button' || t === 'summary') return 'button';
    if (t === 'select') return 'combobox';
    if (t === 'textarea') return 'textbox';
    if (t === 'input') {
      const ty = (el.type || 'text').toLowerCase();
      if (['button', 'submit', 'reset', 'image'].includes(ty)) return 'button';
      if (ty === 'checkbox' || ty === 'radio' || ty === 'file') return ty;
      if (ty === 'search') return 'searchbox';
      return 'textbox';
    }
    if (el.isContentEditable) return 'textbox';
    return 'clickable';
  };
  const nameOf = (el) => {
    let n = el.getAttribute('aria-label') || '';
    if (!n) {
      const ids = el.getAttribute('aria-labelledby');
      if (ids) n = ids.split(/\s+/).map((id) => (el.getRootNode().getElementById?.(id) || document.getElementById(id))?.textContent || '').join(' ');
    }
    if (!n && el.tagName !== 'TEXTAREA' && !el.isContentEditable) n = el.innerText || '';
    if (!n) n = el.getAttribute('placeholder') || el.getAttribute('aria-placeholder') || el.getAttribute('title') || el.getAttribute('alt') || '';
    if (!n && el.tagName === 'INPUT' && ['submit', 'button'].includes(el.type)) n = el.value || '';
    if (!n) { const img = el.querySelector?.('img[alt], svg[aria-label]'); if (img) n = img.getAttribute('alt') || img.getAttribute('aria-label') || ''; }
    return n.replace(/\s+/g, ' ').trim().slice(0, 70);
  };
  const box = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    if (r.bottom < 0 || r.right < 0 || r.left > vw || r.top > vh * 3) return null;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return null;
    return r;
  };

  const picked = [];
  for (const el of found) {
    const role = roleOf(el);
    const r = role === 'file' ? { left: 0, top: 0, width: 0, height: 0 } : box(el);   // file inputs are usually hidden
    if (!r) continue;
    const name = nameOf(el);
    if (!name && !['textbox', 'searchbox', 'file', 'combobox', 'checkbox', 'radio'].includes(role)) continue;
    // drop a wrapper that duplicates the element it contains (same name, same box)
    const dupe = picked.find((p) => p.name === name && Math.abs(p.r.left - r.left) < 4 && Math.abs(p.r.top - r.top) < 4);
    if (dupe) continue;
    picked.push({ el, role, name, r });
  }
  // in view first (top to bottom), then below the fold
  picked.sort((a, b) => {
    const av = a.r.top < vh ? 0 : 1, bv = b.r.top < vh ? 0 : 1;
    return av - bv || a.r.top - b.r.top || a.r.left - b.r.left;
  });
  const keep = picked.slice(0, max);

  window.__agentEls = keep.map((p) => p.el);
  const els = keep.map((p, i) => {
    const o = { i, r: p.role, n: p.name, x: Math.round(p.r.left + p.r.width / 2), y: Math.round(p.r.top + p.r.height / 2), w: Math.round(p.r.width), h: Math.round(p.r.height) };
    if (['textbox', 'searchbox'].includes(p.role)) o.v = (p.el.value ?? p.el.innerText ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (p.el.disabled || p.el.getAttribute('aria-disabled') === 'true') o.d = 1;
    return o;
  });

  // Short notes the brain/runner can use: open dialogs, and alert/status/toast text (errors!).
  const notes = [];
  for (const d of document.querySelectorAll('[role=dialog], [role=alertdialog]')) {
    const t = d.getAttribute('aria-label') || d.querySelector('h1,h2,h3,[role=heading]')?.innerText || '';
    if (t && box(d)) notes.push(`dialog: ${t.replace(/\s+/g, ' ').trim().slice(0, 60)}`);
  }
  for (const a of document.querySelectorAll('[role=alert], [role=status], [aria-live=assertive]')) {
    const t = (a.innerText || '').replace(/\s+/g, ' ').trim();
    if (t && box(a)) notes.push(`alert: ${t.slice(0, 100)}`);
  }
  return { url: location.href, title: document.title.slice(0, 100), els, notes: notes.slice(0, 6) };
}

export async function observe(page, { max = 120 } = {}) {
  await settle(page);
  try { return await page.evaluate(snapshotInPage, { max }); }
  catch { await settle(page); return page.evaluate(snapshotInPage, { max }); }   // page swapped under us
}

// Compact text for the brain: "12 button "Post" @930,642"
export function forBrain(snap, { max = 60, nameLen = 40 } = {}) {
  const lines = snap.els.slice(0, max).map((e) => {
    let s = `${e.i} ${e.r} "${e.n.slice(0, nameLen)}" @${e.x},${e.y}`;
    if (e.v) s += ` value="${e.v.slice(0, 30)}"`;
    if (e.d) s += ' (disabled)';
    return s;
  });
  return lines.join('\n');
}
