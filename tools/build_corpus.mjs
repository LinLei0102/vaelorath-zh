// Assemble the full translation corpus from all sources, dedupe, report coverage and leftovers.
import fs from 'node:fs';
const en = JSON.parse(fs.readFileSync('src/i18n_en.json', 'utf8'));
const bil = JSON.parse(fs.readFileSync('build/bilin2.json', 'utf8'));
const tern = JSON.parse(fs.readFileSync('build/ternary_byvalue.json', 'utf8'));
const kept = JSON.parse(fs.readFileSync('build/rest_kept.json', 'utf8'));

const corpus = {}; // en -> {srcs:[]}
function add(v, src) { (corpus[v] = corpus[v] || { srcs: [] }).srcs.push(src); }

for (const [k, v] of Object.entries(en)) if (v !== 'Vaelorath') add(v, 'i18n:' + k);
for (const p of bil.pairs) for (const v of p.en) add(v, 'field:' + p.f.split('-')[0] + ':' + p.base);
for (const p of bil.bgEn) add(p.en, 'bgen:' + p.f.split('-')[0]);
for (const p of tern) add(p.en, 'tern:' + p.f.split('-')[0]);

const known = new Set(Object.keys(corpus));
// leftovers
const lib = [
  /abort auxClick/, /^\^\[/, /React/, /react-router/, /Router basename/, /Route path/, /Absolute route path/,
  /useSearchParams/, /useViewTransitionState/, /URLSearchParams/, /JSON\.stringify/, /javascript:throw/,
  /mousedown mouseup/, /^\(or maybe /,
];
const leftover = [];
for (const c of kept) {
  if (known.has(c.v)) continue;
  if (lib.some(r => r.test(c.v))) continue;
  leftover.push(c);
}
fs.writeFileSync('build/corpus.json', JSON.stringify(corpus, null, 1));
fs.writeFileSync('build/leftover.json', JSON.stringify(leftover, null, 1));
const n = Object.keys(corpus).length;
console.log('corpus unique strings', n, 'chars', Object.keys(corpus).join('').length);
const bySrc = {};
for (const v of Object.values(corpus)) { const s = v.srcs[0].split(':')[0]; bySrc[s] = (bySrc[s] || 0) + 1; }
console.log('by first src', bySrc);
const lf = {};
for (const c of leftover) { lf[c.f] = (lf[c.f] || 0) + 1; }
console.log('leftover', leftover.length, 'chars', leftover.reduce((a, c) => a + c.v.length, 0), lf);
const sorted = [...leftover].sort((a, b) => b.v.length - a.v.length);
for (const c of sorted.slice(0, 40)) console.log('  ?', c.f.slice(0, 12), c.q, JSON.stringify(c.v).slice(0, 110));
