// Reference-counted page scroll lock. Several popups (or a popup plus a drawer) can be open at once;
// the page scrolls again only when the last one closes. Always returns an idempotent unlock function.
let count = 0;
let saved = '';
export function lockScroll() {
  if (count++ === 0) { saved = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
  let released = false;
  return () => { if (released) return; released = true; if (--count === 0) document.body.style.overflow = saved; };
}
