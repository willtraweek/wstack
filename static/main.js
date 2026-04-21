import { prepare, layout } from './pretext.js';

await document.fonts.ready;

const nodes = Array.from(document.querySelectorAll('[data-pretext]'));
const prepared = new WeakMap();

function fontFor(el) {
  const cs = getComputedStyle(el);
  const weight = cs.fontWeight || '400';
  const style = cs.fontStyle || 'normal';
  const size = cs.fontSize || '15px';
  const family = cs.fontFamily || 'sans-serif';
  const lh = cs.lineHeight && cs.lineHeight !== 'normal' ? `/${cs.lineHeight}` : '';
  return `${style} ${weight} ${size}${lh} ${family}`;
}

function lineHeightPx(el) {
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight);
  if (Number.isFinite(lh)) return lh;
  return parseFloat(cs.fontSize) * 1.2;
}

function prepareNode(el) {
  try {
    const handle = prepare(el.textContent || '', fontFor(el));
    prepared.set(el, handle);
  } catch (err) {
    console.warn('[pretext] prepare failed for', el, err);
  }
}

function relayoutNode(el) {
  const handle = prepared.get(el);
  if (!handle) return;
  const w = el.clientWidth;
  if (!w) return;
  try {
    const { height } = layout(handle, w, lineHeightPx(el));
    if (height && Number.isFinite(height)) {
      el.style.minHeight = `${Math.ceil(height)}px`;
    }
  } catch (err) {
    console.warn('[pretext] layout failed for', el, err);
  }
}

function relayoutAll() {
  for (const el of nodes) relayoutNode(el);
}

nodes.forEach(prepareNode);
relayoutAll();

const ro = new ResizeObserver(() => relayoutAll());
ro.observe(document.body);

const mo = new MutationObserver((records) => {
  const touched = new Set();
  for (const rec of records) {
    let t = rec.target;
    while (t && t.nodeType !== 1) t = t.parentNode;
    if (!t) continue;
    const host = t.closest?.('[data-pretext]');
    if (host) touched.add(host);
  }
  for (const el of touched) {
    prepareNode(el);
    relayoutNode(el);
  }
});
for (const el of nodes) {
  if (el.isContentEditable) {
    mo.observe(el, { characterData: true, childList: true, subtree: true });
  }
}

document.fonts.addEventListener?.('loadingdone', relayoutAll);

document.addEventListener('paste', (e) => {
  if (!(e.target instanceof Element)) return;
  if (!e.target.closest('[contenteditable="true"]')) return;
  e.preventDefault();
  const text = (e.clipboardData || window.clipboardData).getData('text/plain');
  document.execCommand('insertText', false, text);
});
