// Extract bilingual patterns: language ternaries (en side) and *Bg/*En paired fields.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const ASSETS = path.join(ROOT, 'site', 'assets');
const out = { ternary: [], pairs: [] };

function readLit(s, i) {
  // returns [value, nextIndex] evaluating a JS string literal starting at s[i] (quote chars)
  const q = s[i];
  if (q !== '"' && q !== "'" && q !== '`') return null;
  let j = i + 1, raw = '';
  let depth = 0;
  while (j < s.length) {
    const c = s[j];
    if (q === '`' && c === '$' && s[j + 1] === '{') { depth++; j += 2; raw += '${'; continue; }
    if (q === '`' && depth > 0) {
      if (c === '{') depth++;
      else if (c === '}') depth--;
      raw += c; j++; continue;
    }
    if (c === '\\') { raw += c + s[j + 1]; j += 2; continue; }
    if (c === q) { j++; break; }
    raw += c; j++;
  }
  return [unesc(raw), j];
}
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

for (const fn of fs.readdirSync(ASSETS)) {
  if (!fn.endsWith('.js')) continue;
  const s = fs.readFileSync(path.join(ASSETS, fn), 'utf8');
  // --- ternaries: X==="bg"?A:B  or  X==="en"?A:B
  for (const m of s.matchAll(/===?\s*["'](bg|en)["']\s*\?/g)) {
    const lang = m[1];
    let i = m.index + m[0].length;
    while (/\s/.test(s[i])) i++;
    const a = readLit(s, i);
    if (!a) continue;
    let j = a[1];
    while (/\s/.test(s[j])) j++;
    if (s[j] !== ':') continue;
    j++;
    while (/\s/.test(s[j])) j++;
    const b = readLit(s, j);
    if (!b) continue;
    const enVal = lang === 'bg' ? b[0] : a[0];
    const bgVal = lang === 'bg' ? a[0] : b[0];
    if (/[A-Za-z]/.test(enVal) && !/[А-Яа-я]/.test(enVal)) {
      out.ternary.push({ f: fn, at: m.index, en: enVal, bg: bgVal, tpl: s[m.index + m[0].length] === ' ' ? s.slice(a[1], a[1] + 80) : '' });
    }
  }
  // --- paired *En fields
  for (const m of s.matchAll(/([A-Za-z0-9_]+)En\s*:\s*/g)) {
    const prop = m[1];
    const enLit = readLit(s, m.index + m[0].length);
    if (!enLit) continue;
    // look for sibling <prop>Bg within +-1500 chars
    const around = s.slice(Math.max(0, m.index - 1500), m.index + 1500);
    const bgMatch = new RegExp(prop + 'Bg\\s*:\\s*').exec(around);
    let bgVal = null;
    if (bgMatch) {
      const b = readLit(around, bgMatch.index + bgMatch[0].length);
      if (b) bgVal = b[0];
    }
    out.pairs.push({ f: fn, at: m.index, prop, en: enLit[0], bg: bgVal });
  }
}
fs.writeFileSync(path.join(ROOT, 'build', 'bilin.json'), JSON.stringify(out, null, 1));
console.log('ternary(en)', out.ternary.length, 'unique en', new Set(out.ternary.map(x => x.en)).size);
console.log('pairs', out.pairs.length, 'unique en', new Set(out.pairs.map(x => x.en)).size, 'with bg', out.pairs.filter(x => x.bg).length);
console.log('--- sample ternary');
for (const t of out.ternary.slice(0, 8)) console.log(' ', t.f, JSON.stringify(t.en).slice(0, 110));
console.log('--- sample pairs');
for (const t of out.pairs.slice(0, 8)) console.log(' ', t.f, t.prop, JSON.stringify(t.en).slice(0, 90));
