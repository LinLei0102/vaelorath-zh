// Build extras corpus: English-only display strings (legal, item names/flavor, admin, misc).
import fs from 'node:fs';
const lo = JSON.parse(fs.readFileSync('build/leftover.json', 'utf8'));
const en = JSON.parse(fs.readFileSync('src/i18n_en.json', 'utf8'));
const enVals = new Set(Object.values(en));
const bil = JSON.parse(fs.readFileSync('build/bilin2.json', 'utf8'));
const bilSet = new Set([...bil.pairs.flatMap(p => p.en), ...bil.bgEn.map(p => p.en), ...bil.ternary.map(p => p.en)]);
const tern = JSON.parse(fs.readFileSync('build/ternary_byvalue.json', 'utf8'));
for (const t of tern) bilSet.add(t.en);

const NOISE = [
  /forceFrameRate/, /react-router/, /Router/, /use[A-Z][a-z]+\(\)/, /DataRouter/, /HydratedRouter/, /render a collection/,
  /Cannot submit/, /takes an object of state variables/, /full message or use/, /view transition/i, /viewTransition/i,
  /You must render/, /^\[object Object\]$/, /^object with keys \{?/, /^ at new $/, /^Suspense Fallback$/,
  /Error generating stack/, /^not all$/, /A history only accepts/, /No window\.location/, /External navigation/,
  /An index route cannot/, /useFormAction/, /^<g transform=/, /^<svg xmlns/, /Invalid IconifyPreload/, /^\] is invalid\.?$/,
  /Kevin MacLeod/, /^Lord of the Land$/, /^Drums of the Deep$/, /^The Pyre$/, /^Teller of the Tales$/, /^Suonatore di Liuto$/,
  /^rpg-btn/, /^rpg-panel/, /^rpg-recessed/, /^drop-shadow\(/, /^xMidYMin/, /^\[push\]/, /^focus:outline-none/,
  /^beast-shiny-sweep/, /^bold 22px/, /^🔥 Combo x$/, /^noopener noreferrer$/, /^Tebex Limited$/, /^\.? ?\(handles payment/,
  /^list-disc/, /^ \. /, /^Error: /, /requires a `/, /^`[a-zA-Z]/, /must be used (inside|within)/, /^Cannot (?:read|destructure)/,
  /is not a valid/, /^Invalid /, /^Failed to load resource/, /^Unexpected /, /^Minified /, /^Element type/, /^Each child in a list/,
  /^Cannot update a component/, /^Cannot unmount/, /^Maximum update depth/, /^Objects are not valid/, /^Functions are not valid/,
  /^Rendered (?:fewer|more) hooks/, /^Rendered (?:more|fewer) hooks/, /^Should have a queue/, /^Unknown root exit status/,
  /^A React component suspended/, /^The server did not finish/, /^A component suspended/, /^This Suspense boundary/,
  /^The final argument passed to/, /^Expected /, /^The ratio attribute/, /^An error occurred/, /^Hydration failed/, /^Text content does not match/,
  /^Multiple read operations/, /^Please use `/, /^The `children` prop/, /^Cannot pass ref/,
];
function isNoise(v) {
  if (NOISE.some(r => r.test(v))) return true;
  if (/^[a-z0-9-]+ [a-z0-9-]+( [a-z0-9:./[\]-]+)+$/.test(v)) return true; // css chains
  if (/^(?:rpg-|text-|bg-|border-|hover:|focus:)/.test(v)) return true;
  return false;
}
const extras = {};
for (const c of lo) {
  const v = c.v;
  if (enVals.has(v) || bilSet.has(v)) continue;
  if (!/[a-z] [a-z]/i.test(v)) continue;
  if (isNoise(v)) continue;
  if (c.v.includes('${') && c.f !== 'LegalPages-B9UErWF5.js') continue; // templates handled by rules layer
  (extras[c.f] = extras[c.f] || new Set()).add(v);
}
const out = {};
for (const [f, s] of Object.entries(extras)) out[f] = [...s];
fs.writeFileSync('build/extras.json', JSON.stringify(out, null, 1));
let tot = 0;
for (const [f, a] of Object.entries(out)) { tot += a.length; console.log(f, a.length, a.join('').length); }
console.log('TOTAL extras', tot, 'chars', Object.values(out).flat().join('').length);
