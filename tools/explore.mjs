// Explore the game: click Play Now, enter the game, dump screens & network.
import { chromium } from 'playwright';
import fs from 'node:fs';

const SHOT = 'build/shots';
fs.mkdirSync(SHOT, { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });
const page = await ctx.newPage();
const netLog = [];
page.on('response', async r => {
  const u = r.url();
  if (!/(^|\.)vaelorath\.com/.test(new URL(u).hostname)) return;
  let size = 0; try { size = (await r.body()).length; } catch {}
  netLog.push({ u: u.replace('https://vaelorath.com', ''), s: r.status(), size, ct: r.headers()['content-type'] || '' });
});
page.on('pageerror', e => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') console.log('[cerr]', m.text().slice(0, 200)); });

async function dump(label) {
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => ({
    text: document.body.innerText.slice(0, 4000),
    buttons: [...document.querySelectorAll('button, a, [role=button]')].map(e => (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean).slice(0, 80),
    inputs: [...document.querySelectorAll('input, textarea, select')].map(e => `${e.tagName.toLowerCase()} type=${e.type} ph="${e.placeholder || ''}" name="${e.name || ''}"`),
  }));
  console.log(`\n===== ${label} =====`);
  console.log('TEXT:', info.text.replace(/\n+/g, ' | ').slice(0, 1500));
  console.log('BTNS:', JSON.stringify(info.buttons));
  console.log('INPUTS:', JSON.stringify(info.inputs));
  await page.screenshot({ path: `${SHOT}/${label}.png`, fullPage: false });
  return info;
}

await page.goto('https://vaelorath.com/', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(2000);
// Accept cookies if present
const accept = page.getByRole('button', { name: /Accept All/i });
if (await accept.count()) { await accept.first().click().catch(() => {}); await page.waitForTimeout(500); }
await page.getByRole('button', { name: /^Play Now$/i }).first().click().catch(e => console.log('click fail', e.message));
await dump('after_playnow');

// Look for name input / confirm
const names = await page.evaluate(() => [...document.querySelectorAll('input')].map(i => i.placeholder));
if (names.length) {
  const nameInput = page.locator('input').first();
  await nameInput.fill('Tester' + Math.floor(Math.random() * 900 + 100)).catch(() => {});
  await page.waitForTimeout(300);
  // click a proceed button if any
  for (const label of ['Continue', 'Start', 'Create', 'Enter', 'Confirm', 'Play Now', 'Begin']) {
    const b = page.getByRole('button', { name: new RegExp('^' + label, 'i') });
    if (await b.count()) { await b.first().click().catch(() => {}); console.log('clicked', label); break; }
  }
  await dump('after_name');
}

// Wait for game to settle and dump again
await page.waitForTimeout(4000);
await dump('game_home');

fs.writeFileSync('build/netlog_explore.json', JSON.stringify(netLog, null, 1));
await ctx.storageState({ path: 'build/state_explore.json' });
console.log('NET:', netLog.map(n => `${n.s} ${n.size} ${n.u}`).join('\n'));
await browser.close();
