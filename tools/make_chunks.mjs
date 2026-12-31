// Emit translation input chunks from the assembled corpus.
// Order: i18n dict by key → bilingual pairs → ternaries → extras (index items, legal, admin).
import fs from 'node:fs';
const en = JSON.parse(fs.readFileSync('src/i18n_en.json', 'utf8'));
const bil = JSON.parse(fs.readFileSync('build/bilin2.json', 'utf8'));
const tern = JSON.parse(fs.readFileSync('build/ternary_byvalue.json', 'utf8'));
const extras = JSON.parse(fs.readFileSync('build/extras.json', 'utf8'));

const seen = new Set();
const items = []; // {s, tag}
function add(s, tag) {
  if (!s || typeof s !== 'string') return;
  const t = s;
  if (t === 'Vaelorath') return;
  if (seen.has(t)) return;
  seen.add(t);
  items.push({ s: t, tag });
}
// 1) i18n dict (keys sorted)
for (const k of Object.keys(en).sort()) add(en[k], 'i18n:' + k);
// 2) bilingual pairs
for (const p of bil.pairs) for (const v of p.en) add(v, 'pair:' + p.f.split('-')[0] + ':' + p.base);
for (const p of bil.bgEn) add(p.en, 'bgen:' + p.f.split('-')[0]);
for (const p of tern) add(p.en, 'tern:' + p.f.split('-')[0]);
// 3) extras
for (const [f, arr] of Object.entries(extras)) for (const v of arr) add(v, 'extra:' + f.split('-')[0]);

const MAXN = 110, MAXC = 4200;
const chunks = []; let cur = [], curC = 0;
for (const it of items) {
  if (cur.length && (cur.length >= MAXN || curC + it.s.length > MAXC)) { chunks.push(cur); cur = []; curC = 0; }
  cur.push(it); curC += it.s.length;
}
if (cur.length) chunks.push(cur);
fs.mkdirSync('dict/in', { recursive: true });
fs.rmSync('dict/in', { recursive: true, force: true });
fs.mkdirSync('dict/in', { recursive: true });
chunks.forEach((c, i) => {
  const name = String(i + 1).padStart(2, '0');
  fs.writeFileSync(`dict/in/chunk_${name}.json`, JSON.stringify({ items: c }, null, 1));
});
fs.writeFileSync('build/chunks_index.json', JSON.stringify(chunks.map((c, i) => ({ chunk: String(i + 1).padStart(2, '0'), n: c.length, chars: c.reduce((a, x) => a + x.s.length, 0), tags: [...new Set(c.map(x => x.tag.split(':')[0]))] })), null, 1));
console.log('total unique', items.length, 'chars', items.reduce((a, x) => a + x.s.length, 0), 'chunks', chunks.length);
console.log(chunks.map((c, i) => `${String(i + 1).padStart(2, '0')}:${c.length}`).join(' '));
