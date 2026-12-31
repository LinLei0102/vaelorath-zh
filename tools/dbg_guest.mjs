import { chromium } from 'playwright';
import fs from 'node:fs';
const cookie = fs.readFileSync('build/guest_cookie.txt', 'utf8').trim();
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
await ctx.addCookies([{ name: 'vaelorath_sid', value: cookie, domain: 'vaelorath.com', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' }]);
const page = await ctx.newPage();
page.on('response', async r => {
  const u = r.url();
  if (!u.includes('/api/')) return;
  let b = ''; try { b = await r.text(); } catch {}
  console.log('API', r.status(), r.request().method(), u.replace('https://vaelorath.com', ''), '::', b.slice(0, 300).replace(/\n/g, ' '));
});
page.on('console', m => console.log('CON', m.type(), m.text().slice(0, 300)));
await page.goto('https://vaelorath.com/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(6000);
console.log('URL', page.url());
console.log('TEXT', (await page.evaluate(() => document.body.innerText)).slice(0, 1500).replace(/\n+/g, ' | '));
await page.screenshot({ path: 'build/shots/dbg_guest.png' });
// also dump localStorage
console.log('LS', JSON.stringify(await page.evaluate(() => Object.assign({}, localStorage))));
await browser.close();
