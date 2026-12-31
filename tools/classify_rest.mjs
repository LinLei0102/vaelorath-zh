// Classify remaining English literals: exclude i18n keys, library internals, tails; output reviewable list.
import fs from 'node:fs';
const en = JSON.parse(fs.readFileSync('src/i18n_en.json', 'utf8'));
const enKeys = new Set(Object.keys(en));
const enVals = new Set(Object.values(en));
const lits = JSON.parse(fs.readFileSync('build/literals_decoded.json', 'utf8'));

const LIB_HINTS = [
  /\bReact\b/, /react-router/, /`use[A-Z]/, /useSearchParams/, /useViewTransition/, /RouterProvider/,
  /^mousedown mouseup/, /^abort canplay/, /^\^\[/, /^\$\^/, /JSON\.stringify/, /Router basename/,
  /Route path/, /Absolute route path/, /URLSearchParams/, /javascript:throw/,
  /ReactDOM/, /Minified React error/, /Expected .* to /, /Cannot read propert/,
  /^[a-z]+(\s+[a-z]+){6,}$/ // long lowercase event lists
];
function isLib(v) {
  if (LIB_HINTS.some(r => r.test(v))) return true;
  if (/^[a-z0-9_.-]+$/.test(v)) return true; // single token id
  if (/^[a-z]+([A-Z][a-z]+)+(\.|$)/.test(v)) return true; // camelCase identifiers
  return false;
}
function looksEn(v) {
  if (v.length < 4 || v.length > 800) return false;
  if (!/[A-Za-z]{2}/.test(v)) return false;
  if (/[А-Яа-я]/.test(v)) return false;
  if (!/[aeiouAEIOU]/.test(v)) return false;
  if (/^(https?:)?\//.test(v)) return false;
  if (/\.(js|css|png|webp|jpg|svg|json|woff2?|ts|mjs|txt|md)$/.test(v)) return false;
  if (/\b(?:px|rem|rgba?|var\(--|calc\(|translate-|rotate-|duration-|ease-|rounded-|flex |grid |text-(?:xs|sm|base|lg|xl|\d)|bg-|border-|hover:|focus:|sm:|md:|lg:|w-|h-|p[xy]?-|m[xy]?-|gap-|items-|justify-)/.test(v)) return false;
  const words = (v.match(/[A-Za-z][A-Za-z'’-]*/g) || []).length;
  if (words < 2) return false;
  if (/[{}]|=>|function\s*\(|return |const |var |typeof /.test(v)) return false;
  return true;
}

const groups = {};
for (const l of lits) {
  const v = l.v;
  if (enKeys.has(v) || enVals.has(v)) continue;
  if (isLib(v) || !looksEn(v)) continue;
  (groups[l.f] = groups[l.f] || new Map()).set(v, true);
}
const out = {};
let total = 0;
for (const [f, m] of Object.entries(groups)) { out[f] = [...m.keys()]; total += out[f].length; }
fs.writeFileSync('build/rest_by_file.json', JSON.stringify(out, null, 1));
for (const [f, arr] of Object.entries(out)) console.log(f, arr.length, 'chars', arr.join('').length);
console.log('TOTAL', total);
