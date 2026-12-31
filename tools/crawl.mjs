// Guest-session exploration: load site with guest cookie, dump screens & network, save storage state.
import { chromium } from 'playwright';
import fs from 'node:fs';

const cookie = fs.readFileSync('build/guest_cookie.txt', 'utf8').trim();
const SHOT = 'build/shots';
fs.mkdirSync(SHOT, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
await ctx.addCookies([{ name: 'vaelorath_sid', value: cookie, domain: 'vaelorath.com', path: '/', httpOnly: true, secure: true, sameSite: 'Lax' }]);
const page = await ctx.newPage();
const netLog = [];
page.on('response', async r => {
  const u = r.url();
  let host = ''; try { host = new URL(u).hostname; } catch {}
  if (!/(^|\.)vaelorath\.com$/.test(host)) return;
  let size = 0; try { size = (await r.body()).length; } catch {}
  netLog.push(`${r.status()} ${size} ${u.replace('https://vaelorath.com', '')}`);
});
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') console.log('[cerr]', m.text().slice(0, 200)); });

async function dump(label, full = 4000) {
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => ({
    url: location.pathname,
    text: document.body.innerText.slice(0, 6000),
    buttons: [...document.querySelectorAll('button, a, [role=button]')].map(e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean).slice(0, 100),
    inputs: [...document.querySelectorAll('input, textarea, select')].map(e => `${e.tagName.toLowerCase()} type=${e.type} ph="${e.placeholder || ''}" name="${e.name || ''}"`),
  }));
  console.log(`\n===== ${label} (${info.url}) =====`);
  console.log('TEXT:', info.text.replace(/\n+/g, ' | ').slice(0, full));
  console.log('BTNS:', JSON.stringify(info.buttons));
  console.log('INPUTS:', JSON.stringify(info.inputs));
  await page.screenshot({ path: `${SHOT}/${label}.png`, fullPage: false });
  fs.writeFileSync(`build/dump_${label}.json`, JSON.stringify(info, null, 1));
  return info;
}

await page.goto('https://vaelorath.com/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(2500);
const accept = page.getByRole('button', { name: /Accept All/i });
if (await accept.count()) { await accept.first().click().catch(() => {}); await page.waitForTimeout(400); }
await dump('g_loaded');
await page.waitForTimeout(3000);
await dump('g_loaded2');
fs.writeFileSync('build/netlog_guest.json', netLog.join('\n'));
await ctx.storageState({ path: 'build/state_guest.json' });
console.log('\nNET:\n' + netLog.join('\n'));
await browser.close();
