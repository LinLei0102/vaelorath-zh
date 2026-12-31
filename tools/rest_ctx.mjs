// Find remaining English display candidates with JSX context classification.
import fs from 'node:fs';
const en = JSON.parse(fs.readFileSync('src/i18n_en.json', 'utf8'));
const enSet = new Set([...Object.keys(en), ...Object.values(en)]);
const bil = JSON.parse(fs.readFileSync('build/bilin2.json', 'utf8'));
const bilSet = new Set([...bil.pairs.flatMap(p => p.en), ...bil.bgEn.map(p => p.en), ...bil.ternary.map(p => p.en)]);
const lits = JSON.parse(fs.readFileSync('build/literals_decoded.json', 'utf8'));
const files = {}; const src = f => files[f] || (files[f] = fs.readFileSync('site/assets/' + f, 'utf8'));

function looksEn(v) {
  if (v.length < 4 || v.length > 900) return false;
  if (!/[A-Za-z]{2}/.test(v) || /[А-Яа-я]/.test(v) || !/[aeiouAEIOU]/.test(v)) return false;
  if (/^[a-z0-9_.-]+$/.test(v)) return false;
  if (/^(https?:)?\//.test(v)) return false;
  const words = (v.match(/[A-Za-z][A-Za-z'’-]*/g) || []);
  if (words.length < 2) return false;
  if (/^(?:game-icons|lucide):/.test(v)) return false;
  if (/^(?:flex|grid|inline|block|absolute|relative|fixed|sticky|hidden|w-|h-|text-|bg-|border|rounded|px-|py-|p-|m-|gap-|items-|justify-|font-|leading-|tracking-|overflow|truncate|uppercase|italic|underline|opacity|shadow|z-|top-|left-|right-|bottom-|inset|col-|row-|space-|min-|max-|aspect-|order-|self-|place-|object-|pointer-|select-|cursor-|transition|duration-|ease-|animate-|backdrop-|ring-|divide-|sr-only|whitespace-|break-|line-|no-)/.test(v)) return false;
  if (/\b(?:text-\[|text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|amber|red|emerald|slate|white|black|zinc|stone|orange|yellow|green|blue|purple|pink|rose|cyan|teal|lime|indigo|violet|fuchsia|sky|neutral|gray)\b)/.test(v)) return false;
  if (/^[a-z-]+ [a-z0-9-]+( [a-z0-9:./-]+)+$/.test(v) && !/[.,!?]/.test(v)) return false;
  return true;
}

const cands = [];
for (const l of lits) {
  if (enSet.has(l.v) || bilSet.has(l.v)) continue;
  if (!looksEn(l.v)) continue;
  const s = src(l.f); const before = s.slice(Math.max(0, l.st - 40), l.st);
  let ctx = 'other';
  if (/children:\s*$/.test(before)) ctx = 'children';
  else if (/placeholder:\s*$/.test(before)) ctx = 'placeholder';
  else if (/aria-label:\s*$/.test(before)) ctx = 'aria';
  else if (/title:\s*$/.test(before)) ctx = 'title';
  else if (/alt:\s*$/.test(before)) ctx = 'alt';
  else if (/label:\s*$/.test(before)) ctx = 'label';
  cands.push({ v: l.v, q: l.q, f: l.f, ctx, st: l.st });
}
const byCtx = {}; for (const c of cands) byCtx[c.ctx] = (byCtx[c.ctx] || 0) + 1;
console.log('candidates', cands.length, 'by ctx', byCtx, 'chars', cands.reduce((a, c) => a + c.v.length, 0));
const byQ = {}; for (const c of cands) byQ[c.q] = (byQ[c.q] || 0) + 1; console.log(byQ);
fs.writeFileSync('build/rest_cands2.json', JSON.stringify(cands, null, 1));
const other = cands.filter(c => c.ctx === 'other').sort((a, b) => b.v.length - a.v.length);
console.log('other', other.length);
for (const c of other.slice(0, 30)) console.log(' ', c.q, c.f.slice(0, 14), JSON.stringify(c.v).slice(0, 130));
