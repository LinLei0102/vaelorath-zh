// Robust extraction of ALL bilingual English display strings from bundles.
// Handles: A) XxxBg:/XxxEn: fields (string or arrays), B) {bg:"",en:""} pairs, C) X==="bg"?A:B ternaries.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('.');
const ASSETS = path.join(ROOT, 'site', 'assets');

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

// Parse a JS string literal at s[i] -> {v, end}
function parseStr(s, i) {
  const q = s[i];
  if (q !== '"' && q !== "'" && q !== '`') return null;
  let j = i + 1, raw = '';
  let depth = 0;
  while (j < s.length) {
    const c = s[j];
    if (q === '`' && c === '$' && s[j + 1] === '{') { depth++; j += 2; raw += '${'; continue; }
    if (q === '`' && depth > 0) {
      if (c === '{') depth++; else if (c === '}') depth--;
      raw += c; j++; continue;
    }
    if (c === '\\') { raw += c + s[j + 1]; j += 2; continue; }
    if (c === q) { j++; return { v: unesc(raw), end: j, tpl: q === '`' }; }
    raw += c; j++;
  }
  return null;
}
function skipWs(s, i) { while (i < s.length && /[\s]/.test(s[i])) i++; return i; }

// Parse a value: string | array (nested) | other scalar
function parseValue(s, i) {
  i = skipWs(s, i);
  const c = s[i];
  if (c === '"' || c === "'" || c === '`') return parseStr(s, i);
  if (c === '[') {
    let j = i + 1; const arr = [];
    while (j < s.length) {
      j = skipWs(s, j);
      if (s[j] === ']') { j++; return { v: arr, end: j, arr: true }; }
      const el = parseValue(s, j);
      if (!el) return null;
      arr.push(el.v);
      j = skipWs(s, el.end);
      if (s[j] === ',') { j++; continue; }
      if (s[j] === ']') { j++; return { v: arr, end: j, arr: true }; }
      return null;
    }
    return null;
  }
  // number / identifier / object → not a string value we track
  const m = /^(?:true|false|null|undefined|-?\d+(?:\.\d+)?|[A-Za-z_$][\w$]*)/.exec(s.slice(i, i + 40));
  if (m) return { v: null, end: i + m[0].length };
  return null;
}

const out = { pairs: [], bgEn: [], ternary: [] };

function flatten(v, acc) {
  if (typeof v === 'string') acc.push(v);
  else if (Array.isArray(v)) for (const x of v) flatten(x, acc);
}

for (const fn of fs.readdirSync(ASSETS)) {
  if (!fn.endsWith('.js')) continue;
  const s = fs.readFileSync(path.join(ASSETS, fn), 'utf8');

  // A) XxxBg / XxxEn fields in source order, paired by nearest unmatched same base
  const lastBg = {};
  for (const m of s.matchAll(/([A-Za-z0-9_]+)(Bg|En)\s*:\s*/g)) {
    const base = m[1], lang = m[2];
    const val = parseValue(s, m.index + m[0].length);
    if (!val) continue;
    const flat = []; flatten(val.v, flat);
    if (!flat.length) continue;
    if (lang === 'Bg') { lastBg[base] = { en: [], bg: flat, at: m.index }; continue; }
    const enStr = flat.filter(x => /[A-Za-z]/.test(x) && !/[А-Яа-я]/.test(x));
    if (!enStr.length) continue;
    const bg = lastBg[base] ? lastBg[base].bg : null;
    out.pairs.push({ f: fn, at: m.index, base, en: enStr, bgCount: bg ? bg.length : 0, enCount: flat.length });
  }

  // B) {bg:"..",en:".."} or {en:"..",bg:".."} in short object literals
  for (const m of s.matchAll(/\{[^{}]{0,400}?\bbg\s*:\s*/g)) {
    const st = parseValue(s, m.index + m[0].length);
    if (!st || typeof st.v !== 'string') continue;
    let j = skipWs(s, st.end);
    if (s[j] !== ',') continue;
    const mm = /^\s*,?\s*en\s*:\s*/.exec(s.slice(j, j + 30));
    if (!mm) continue;
    const en = parseValue(s, j + mm[0].length);
    if (!en || typeof en.v !== 'string') continue;
    if (/[A-Za-z]/.test(en.v) && !/[А-Яа-я]/.test(en.v)) out.bgEn.push({ f: fn, at: m.index, bg: st.v, en: en.v });
  }
  // B2) {en:"..",bg:".."}
  for (const m of s.matchAll(/\{[^{}]{0,400}?\ben\s*:\s*/g)) {
    const st = parseValue(s, m.index + m[0].length);
    if (!st || typeof st.v !== 'string') continue;
    let j = skipWs(s, st.end);
    if (s[j] !== ',') continue;
    const mm = /^\s*,?\s*bg\s*:\s*/.exec(s.slice(j, j + 30));
    if (!mm) continue;
    const bg = parseValue(s, j + mm[0].length);
    if (!bg || typeof bg.v !== 'string') continue;
    if (/[A-Za-z]/.test(st.v) && !/[А-Яа-я]/.test(st.v)) out.bgEn.push({ f: fn, at: m.index, bg: bg.v, en: st.v });
  }

  // C) ternaries
  for (const m of s.matchAll(/===?\s*["'](bg|en)["']\s*\?/g)) {
    const lang = m[1];
    let i = m.index + m[0].length;
    const a = parseStr(s, skipWs(s, i));
    if (!a) continue;
    let j = skipWs(s, a.end);
    if (s[j] !== ':') continue;
    const b = parseStr(s, skipWs(s, j + 1));
    if (!b) continue;
    const enVal = lang === 'bg' ? b.v : a.v;
    const bgVal = lang === 'bg' ? a.v : b.v;
    if (/[A-Za-z]/.test(enVal) && !/[А-Яа-я]/.test(enVal)) out.ternary.push({ f: fn, at: m.index, en: enVal, bg: bgVal });
  }
}

fs.writeFileSync(path.join(ROOT, 'build', 'bilin2.json'), JSON.stringify(out, null, 1));
const A = out.pairs.flatMap(p => p.en);
const B = out.bgEn.map(p => p.en);
const C = out.ternary.map(p => p.en);
console.log('A fields:', out.pairs.length, 'strings', A.length, 'chars', A.join('').length);
console.log('B bg/en objs:', out.bgEn.length, 'chars', B.join('').length);
console.log('C ternary:', out.ternary.length, 'chars', C.join('').length);
const all = new Set([...A, ...B, ...C]);
console.log('unique EN strings:', all.size, 'total chars', [...all].join('').length);
