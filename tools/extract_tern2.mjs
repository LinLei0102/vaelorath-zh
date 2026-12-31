// Detect language ternaries by value: `cond ? "bg-side" : "en-side"` where one side has Cyrillic.
import fs from 'node:fs';
import path from 'node:path';

const ASSETS = path.resolve('site/assets');

function unesc(raw) {
  let o = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (c !== '\\') { o += c; continue; }
    const n = raw[++i];
    if (n === 'n') o += '\n'; else if (n === 't') o += '\t'; else if (n === 'r') o += '\r';
    else if (n === 'x') { o += String.fromCharCode(parseInt(raw.slice(i + 1, i + 3), 16)); i += 2; }
    else if (n === 'u') {
      if (raw[i + 1] === '{') { const e = raw.indexOf('}', i); o += String.fromCodePoint(parseInt(raw.slice(i + 2, e), 16)); i = e; }
      else { o += String.fromCharCode(parseInt(raw.slice(i + 1, i + 5), 16)); i += 4; }
    } else if (n === '\n') { /* continuation */ }
    else o += n;
  }
  return o;
}
function parseStr(s, i) {
  while (s[i] === ' ' || s[i] === '\n' || s[i] === '\r' || s[i] === '\t') i++;
  const q = s[i];
  if (q !== '"' && q !== "'" && q !== '`') return null;
  let j = i + 1, raw = '', depth = 0, tpl = q === '`', interp = false;
  while (j < s.length) {
    const c = s[j];
    if (tpl && c === '$' && s[j + 1] === '{') { depth++; interp = true; raw += '${'; j += 2; continue; }
    if (tpl && depth > 0) {
      if (c === '{') depth++;
      else if (c === '}') depth--;
      raw += c; j++; continue;
    }
    if (c === '\\') { raw += c + s[j + 1]; j += 2; continue; }
    if (c === q) { j++; return { v: unesc(raw), end: j, tpl, interp }; }
    raw += c; j++;
  }
  return null;
}

const found = new Map();
for (const fn of fs.readdirSync(ASSETS)) {
  if (!fn.endsWith('.js')) continue;
  const s = fs.readFileSync(path.join(ASSETS, fn), 'utf8');
  let idx = -1;
  while ((idx = s.indexOf('?', idx + 1)) !== -1) {
    // skip '??' and '?.' and optional chaining
    if (s[idx + 1] === '?' || s[idx + 1] === '.' || s[idx - 1] === '?') continue;
    const a = parseStr(s, idx + 1);
    if (!a) continue;
    let j = a.end;
    while (s[j] === ' ' || s[j] === '\n' || s[j] === '\r' || s[j] === '\t') j++;
    if (s[j] !== ':') continue;
    const b = parseStr(s, j + 1);
    if (!b) continue;
    const aBg = /[А-Яа-я]/.test(a.v), bBg = /[А-Яа-я]/.test(b.v);
    if (aBg === bBg) continue;
    const en = aBg ? b : a, bg = aBg ? a : b;
    if (!/[A-Za-z]{2}/.test(en.v)) continue;
    // reject if English side is mostly code
    if (/^[\w./-]+$/.test(en.v)) continue;
    const key = en.v;
    if (!found.has(key)) found.set(key, { f: fn, at: idx, en: en.v, bg: bg.v, enTpl: en.interp, bgTpl: bg.interp });
  }
}
const arr = [...found.values()];
fs.writeFileSync('build/ternary_byvalue.json', JSON.stringify(arr, null, 1));
console.log('found', arr.length, 'with interp', arr.filter(x => x.enTpl).length, 'chars', arr.reduce((a, x) => a + x.en.length, 0));
for (const x of arr.slice(0, 40)) console.log(' ', x.f.slice(0, 14), x.enTpl ? 'T' : ' ', JSON.stringify(x.en).slice(0, 110));
