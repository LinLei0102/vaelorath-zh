// Emit translation chunks for static SEO/marketing pages (visible text nodes + document titles).
import fs from 'node:fs';

const seo = JSON.parse(fs.readFileSync('build/seo_pages.json', 'utf8'));
const seen = new Set();
const items = [];
function add(s) { if (!s || seen.has(s)) return; seen.add(s); items.push(s); }

// shared text first (appears on most pages), then per-page
const counts = {};
for (const r of Object.values(seo)) for (const n of r.nodes) counts[n] = (counts[n] || 0) + 1;
const routes = Object.keys(seo);
// page order: hub first, then spokes
const order = ['/alternatives/', '/best-medieval-browser-rpgs/', '/alternatives/tanoth/', '/alternatives/gladiatus/', '/alternatives/bitefight/', '/alternatives/battleknight/', '/alternatives/shakes-and-fidget/'];
for (const rt of order) { if (!seo[rt]) continue; for (const n of seo[rt].nodes) add(n); }

// titles (from seo pages + public crawl)
const titleChunk = [];
for (const rt of order) if (seo[rt]) titleChunk.push(seo[rt].title);
for (const f of fs.readdirSync('build/public')) {
  if (!f.endsWith('.json')) continue;
  const j = JSON.parse(fs.readFileSync('build/public/' + f, 'utf8'));
  if (/[А-Яа-я]/.test(j.title)) continue;
  if (!titleChunk.includes(j.title)) titleChunk.push(j.title);
}

const MAXN = 90, MAXC = 4200;
const chunks = [];
let cur = [], curC = 0;
for (const s of items) {
  if (cur.length && (cur.length >= MAXN || curC + s.length > MAXC)) { chunks.push(cur); cur = []; curC = 0; }
  cur.push(s); curC += s.length;
}
if (cur.length) chunks.push(cur);
let idx = 32;
for (const c of chunks) {
  fs.writeFileSync(`dict/in/chunk_${idx}.json`, JSON.stringify({ items: c.map(s => ({ s, tag: 'seo' })) }, null, 1));
  console.log('chunk_' + idx, c.length, c.reduce((a, x) => a + x.length, 0));
  idx++;
}
fs.writeFileSync(`dict/in/chunk_${idx}.json`, JSON.stringify({ items: titleChunk.map(s => ({ s, tag: 'title' })) }, null, 1));
console.log('chunk_' + idx, '(titles)', titleChunk.length, titleChunk.join(' || '));
console.log('total seo nodes', items.length, 'chars', items.reduce((a, x) => a + x.length, 0));
