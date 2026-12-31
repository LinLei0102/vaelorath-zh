// Mirror vaelorath.com static assets via a real browser (records all same-origin responses).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve('.');
const SITE = path.join(ROOT, 'site');
const BUILD = path.join(ROOT, 'build');
fs.mkdirSync(BUILD, { recursive: true });
fs.mkdirSync(SITE, { recursive: true });

const responses = [];
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  viewport: { width: 1440, height: 900 },
  locale: 'en-US',
});
const page = await ctx.newPage();

function save(url, status, contentType, buf) {
  try {
    const u = new URL(url);
    if (!/(^|\.)vaelorath\.com$/.test(u.hostname)) return null;
    let rel = decodeURIComponent(u.pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (u.search) rel += '__q_' + Buffer.from(u.search).toString('hex').slice(0, 40);
    const dest = path.join(SITE, rel.replace(/^\/+/, ''));
    if (dest.startsWith(SITE)) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, buf);
    }
    return path.relative(SITE, dest).replace(/\\/g, '/');
  } catch (e) {
    return null;
  }
}

page.on('response', async (resp) => {
  const url = resp.url();
  let ct = '';
  try { ct = (await resp.allHeaders())['content-type'] || ''; } catch {}
  let buf = null;
  try { buf = await resp.body(); } catch {}
  const rec = { url, status: resp.status(), ct, size: buf ? buf.length : 0, saved: null, md5: null };
  if (buf) {
    rec.md5 = crypto.createHash('md5').update(buf).digest('hex');
    rec.saved = save(url, resp.status(), ct, buf);
  }
  responses.push(rec);
});

page.on('console', m => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 200)); });
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 200)));

await page.goto('https://vaelorath.com/', { waitUntil: 'networkidle', timeout: 60000 }).catch(e => console.log('goto:', e.message));
await page.waitForTimeout(5000);

const title = await page.title();
const bodyText = await page.evaluate(() => document.body.innerText.slice(0, 3000));
console.log('TITLE:', title);
console.log('BODY TEXT (first 1200):\n' + bodyText.slice(0, 1200));

// Dump DOM structure summary of interactive elements
const summary = await page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('button, a, [role=button], input, select')) {
    const t = (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    out.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} "${t}"`);
  }
  return out.slice(0, 120);
});
console.log('INTERACTIVE ELEMENTS:\n' + summary.join('\n'));

fs.writeFileSync(path.join(BUILD, 'mirror_responses.json'), JSON.stringify(responses, null, 2));
fs.writeFileSync(path.join(BUILD, 'page_dump.json'), JSON.stringify({ title, bodyText, summary }, null, 2));
console.log('saved responses:', responses.length, 'ok:', responses.filter(r => r.status < 400).length);

// Try pages list
for (const p of ['/alternatives/', '/best-medieval-browser-rpgs/', '/alternatives/tanoth/']) {
  try {
    const r = await page.goto('https://vaelorath.com' + p, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1500);
    console.log('PAGE', p, r.status(), 'saved:', responses[responses.length - 1]?.saved);
  } catch (e) { console.log('PAGE', p, 'ERR', e.message.slice(0, 100)); }
}

fs.writeFileSync(path.join(BUILD, 'mirror_responses.json'), JSON.stringify(responses, null, 2));
await browser.close();
console.log('DONE');
