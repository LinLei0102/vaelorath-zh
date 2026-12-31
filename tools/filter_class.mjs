// Stronger filtering of CSS/class strings among remaining candidates.
import fs from 'node:fs';
const cands = JSON.parse(fs.readFileSync('build/rest_cands2.json', 'utf8'));
const files = {}; const src = f => files[f] || (files[f] = fs.readFileSync('site/assets/' + f, 'utf8'));

const TW = /^(?:[a-z-]+:)*(?:flex|grid|block|inline|hidden|absolute|relative|fixed|sticky|table|contents|w-|h-|min-|max-|size-|p[xytrbl]?-|m[xytrbl]?-|gap-|space-|text-|bg-|from-|via-|to-|border|rounded|ring|shadow|opacity-|z-|top-|left-|right-|bottom-|inset-|col-|row-|order-|self-|place-|items-|justify-|content-|object-|overflow-|pointer-|select-|cursor-|transition|duration-|ease-|delay-|animate-|scale-|rotate-|translate-|origin-|backdrop-|blur|grayscale|filter|divide-|sr-only|whitespace-|break-|truncate|uppercase|lowercase|capitalize|italic|underline|line-through|leading-|tracking-|font-|antialiased|aspect-|align-|align|appearance-|outline-|fill-|stroke-|list-|no-|isolate|snap-|scroll-|touch-|will-|accent-|caret-|resize|shrink|grow|basis-|float-|clear-|box-|decoration-|indent-|normal-|ordinal|tabular-|subpixel|replace-|text-|first:|last:|odd:|even:|disabled:|group-|peer-|data-|aria-|hover:|focus:|active:|visited:|checked:)/;
function twRatio(v) {
  const toks = v.split(/\s+/).filter(Boolean);
  if (!toks.length) return 0;
  let n = 0;
  for (const t of toks) {
    const core = t.replace(/\$\{[^}]*\}/g, '').trim();
    if (!core) { n++; continue; }
    if (TW.test(core) || /^\[[^\]]+\]$/.test(core) || /-\[[^\]]+\]$/.test(core) || /^[a-z]+-\[/.test(core) || /^(?:px|rem|em|%|vh|vw|dvh|fr|ms|s)$/.test(core)) n++;
  }
  return n / toks.length;
}

const kept = [], dropped = [];
for (const c of cands) {
  const s = src(c.f);
  const before = s.slice(Math.max(0, c.st ? c.st - 60 : 0), c.st || 0);
  const isClassCtx = /className\s*:\s*$/.test(before) || /class\s*=\s*$/.test(before);
  const isCnCall = /\b(?:cn|clsx|cx)\(\s*[`"']?$/.test(before);
  const ratio = twRatio(c.v);
  const hasCss = /(?:^|\s)(?:flex|grid|px-|py-|text-(?:xs|sm|base|lg|xl)|rounded|border-|bg-|w-full|h-full|items-|justify-|gap-|font-|opacity-|absolute|relative|overflow-|shrink-0|truncate)/.test(c.v);
  if (isClassCtx || isCnCall || (ratio > 0.18 && hasCss) || (c.v.includes('${') && hasCss && /className|flex |grid |rounded|px-|py-/.test(c.v))) { dropped.push(c); continue; }
  kept.push(c);
}
console.log('kept', kept.length, 'chars', kept.reduce((a, c) => a + c.v.length, 0), 'dropped', dropped.length);
fs.writeFileSync('build/rest_kept.json', JSON.stringify(kept, null, 1));
const byFile = {};
for (const c of kept) { byFile[c.f] = byFile[c.f] || { n: 0, c: 0 }; byFile[c.f].n++; byFile[c.f].c += c.v.length; }
console.log(Object.entries(byFile).sort((a, b) => b[1].c - a[1].c).map(([k, v]) => `${k}: ${v.n}/${v.c}`).join('\n'));
const sorted = [...kept].sort((a, b) => b.v.length - a.v.length);
console.log('--- longest 30');
for (const c of sorted.slice(0, 30)) console.log(' ', c.f.slice(0, 12), c.q, JSON.stringify(c.v).slice(0, 120));
