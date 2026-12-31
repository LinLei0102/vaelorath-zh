// Crawl all publicly accessible routes (no login): rendered text, screenshots, network.
import { chromium } from 'playwright';
import fs from 'node:fs';

const ROUTES = ['/', '/login', '/privacy', '/terms', '/refund-policy', '/data-deletion', '/alternatives/', '/best-medieval-browser-rpgs/', '/alternatives/tanoth/', '/alternatives/gladiatus/', '/alternatives/bitefight/', '/alternatives/battleknight/', '/alternatives/shakes-and-fidget/', '/bg/igri-kato-tanoth-gladiatus/'];
fs.mkdirSync('build/public', { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
const page = await ctx.newPage();
const net = [];
page.on('response', async r => {
  const u = r.url();
  let host = ''; try { host = new URL(u).hostname; } catch {}
  if (!/(^|\.)vaelorath\.com$/.test(host)) return;
  net.push(`${r.status()} ${u.replace('https://vaelorath.com', '')}`);
});
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 200)));
for (const rt of ROUTES) {
  try {
    const resp = await page.goto('https://vaelorath.com' + rt, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1200);
    const acc = page.getByRole('button', { name: /Accept All/i });
    if (await acc.count()) { await acc.first().click().catch(() => { }); await page.waitForTimeout(300); }
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => ({ title: document.title, url: location.pathname, text: document.body.innerText }));
    const slug = rt.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
    fs.writeFileSync(`build/public/${slug}.json`, JSON.stringify(info, null, 1));
    await page.screenshot({ path: `build/public/${slug}.png` });
    console.log(rt, resp.status(), 'chars', info.text.length, 'title:', info.title.slice(0, 60));
  } catch (e) { console.log(rt, 'ERR', e.message.slice(0, 100)); }
}
fs.writeFileSync('build/public_net.txt', net.join('\n'));
await browser.close();
