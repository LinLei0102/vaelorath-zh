// BFS-fetch all JS/CSS chunks and referenced asset files into site/ mirror.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const BASE = 'https://vaelorath.com';
const ROOT = path.resolve('.');
const SITE = path.join(ROOT, 'site');
const seen = new Set();
const queue = ['/assets/index-CGF6PwxS.js', '/assets/index-C05MQQF2.css'];
const extraAssets = new Set();

function localPath(urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0]);
  if (p.startsWith('/')) p = p.slice(1);
  return path.join(SITE, p);
}

async function fetchTo(urlPath) {
  if (seen.has(urlPath)) return null;
  seen.add(urlPath);
  const dest = localPath(urlPath);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
    try {
      return fs.readFileSync(dest, 'utf8');
    } catch { return null; }
  }
  const res = await fetch(BASE + urlPath, { headers: { 'User-Agent': 'Mozilla/5.0 mirror' } });
  if (!res.ok) { console.log('FAIL', res.status, urlPath); return null; }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  const ct = res.headers.get('content-type') || '';
  console.log('OK', buf.length, urlPath, ct);
  return ct.includes('javascript') || ct.includes('css') || /\.(js|css)$/.test(urlPath) ? buf.toString('utf8') : null;
}

while (queue.length) {
  const cur = queue.shift();
  const text = await fetchTo(cur);
  if (!text) continue;
  // chunk references: ./Name-HASH.js or assets/Name-HASH.js or "/assets/..."
  for (const m of text.matchAll(/(?:\.\/|assets\/|\/assets\/)([A-Za-z0-9_-]+-[A-Za-z0-9_-]{8}\.(?:js|css))/g)) {
    const p = '/assets/' + m[1];
    if (!seen.has(p)) queue.push(p);
  }
  // generic asset path strings
  for (const m of text.matchAll(/["'`](\/?(?:assets|assets-stylized|icons|images|img|sprites|audio|sounds)\/[A-Za-z0-9_./-]+\.(?:webp|png|jpg|jpeg|svg|gif|mp3|ogg|wav|json|woff2?|ttf))["'`]/g)) {
    extraAssets.add(m[1].startsWith('/') ? m[1] : '/' + m[1]);
  }
  for (const m of text.matchAll(/["'`](\/[A-Za-z0-9_./-]+\.(?:webp|png|jpg|jpeg|svg|gif|json))["'`]/g)) {
    if (!m[1].startsWith('/assets/')) extraAssets.add(m[1]);
  }
}
console.log('chunks fetched', seen.size, 'extra assets', extraAssets.size);
let okA = 0, failA = 0;
for (const a of [...extraAssets]) {
  if (a.startsWith('/assets/')) continue; // chunks handled above
  const dest = localPath(a);
  if (fs.existsSync(dest)) { okA++; continue; }
  const res = await fetch(BASE + a).catch(() => null);
  if (res && res.ok) {
    const buf = Buffer.from(await res.arrayBuffer());
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    okA++;
  } else { failA++; console.log('MISS asset', res ? res.status : 'ERR', a); }
}
console.log('extra assets ok', okA, 'fail', failA);
