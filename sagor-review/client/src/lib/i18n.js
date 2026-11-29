// Admin language switch (English <-> বাংলা).
// Translation is applied to the rendered page (text, placeholders, titles) from the dictionary in i18n.bn.js,
// so switching language never changes any logic, form value or data. Unknown text is left in English.
import { BN, BN_RULES } from './i18n.bn.js';

const KEY = 'sv_admin_lang';
const norm = (s) => s.toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const NORM_INDEX = new Map(Object.entries(BN).map(([k, v]) => [norm(k), v]));
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);
const ATTRS = ['placeholder', 'title', 'aria-label'];

let lang = 'en';
try { lang = localStorage.getItem(KEY) === 'bn' ? 'bn' : 'en'; } catch { /* storage unavailable */ }
const listeners = new Set();

function lookup(text) {
  if (Object.prototype.hasOwnProperty.call(BN, text)) return BN[text];
  const n = NORM_INDEX.get(norm(text));
  return n !== undefined ? n : null;
}

/** Translate a piece of English text to Bangla (returns the input unchanged when unknown). */
export function translate(text) {
  const raw = String(text ?? '');
  const trimmed = raw.trim();
  if (!trimmed) return raw;
  let out = lookup(trimmed);
  if (out === null) {
    for (const [re, rep] of BN_RULES) {
      const m = trimmed.match(re);
      if (m) { out = trimmed.replace(re, (...args) => rep.replace(/\$(\d)/g, (_, i) => { const g = args[Number(i)]; return lookup(g) ?? g; })); break; }
    }
  }
  if (out === null) return raw;
  return raw.replace(trimmed, () => out);
}
/** For window.confirm()/alert() text written in code. */
export const t = (text) => (lang === 'bn' ? translate(text) : text);
export const getLang = () => lang;
export function setLang(next) {
  lang = next === 'bn' ? 'bn' : 'en';
  try { localStorage.setItem(KEY, lang); } catch { /* ignore */ }
  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  scan(document.body);
  listeners.forEach((fn) => fn(lang));
}
export const onLangChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// --- DOM engine ------------------------------------------------------------------------------
const textState = new WeakMap(); // text node -> { orig, shown }
const attrState = new WeakMap(); // element -> { attr: { orig, shown } }

function skip(node) {
  for (let el = node.parentElement; el; el = el.parentElement) if (SKIP_TAGS.has(el.tagName) || el.hasAttribute('data-no-i18n')) return true;
  return false;
}
function applyText(node) {
  if (skip(node)) return;
  const st = textState.get(node);
  let orig = node.nodeValue;
  if (st && node.nodeValue === st.shown) orig = st.orig; // we wrote this value; keep the English original
  const shown = lang === 'bn' ? translate(orig) : orig;
  if (shown !== node.nodeValue) node.nodeValue = shown;
  if (shown !== orig || st) textState.set(node, { orig, shown });
}
function applyAttrs(el) {
  if (el.hasAttribute('data-no-i18n')) return;
  let map = attrState.get(el);
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const cur = el.getAttribute(a); const st = map?.[a];
    const orig = st && cur === st.shown ? st.orig : cur;
    const shown = lang === 'bn' ? translate(orig) : orig;
    if (shown !== cur) el.setAttribute(a, shown);
    if (shown !== orig || st) { map = map || {}; map[a] = { orig, shown }; attrState.set(el, map); }
  }
}
function scan(root) {
  if (!root) return;
  if (root.nodeType === Node.TEXT_NODE) { applyText(root); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  applyAttrs(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) { if (n.nodeType === Node.TEXT_NODE) applyText(n); else applyAttrs(n); }
}

/** Start observing the page. Call once; returns a stop function. */
export function startI18n() {
  document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
  let queued = new Set(); let scheduled = false;
  const flush = () => { scheduled = false; const items = [...queued]; queued = new Set(); items.forEach(scan); };
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => queued.add(n));
      else if (r.type === 'characterData') queued.add(r.target);
      else if (r.type === 'attributes') queued.add(r.target);
    }
    if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  scan(document.body);
  return () => observer.disconnect();
}
