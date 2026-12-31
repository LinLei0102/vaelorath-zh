// Verify the built userscript on live public pages: residual English scan, screenshots, en/zh roundtrip.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const script = fs.readFileSync('vaelorath-zh.user.js', 'utf8');
const ROUTES = ['/', '/login', '/privacy', '/terms', '/refund-policy', '/data-deletion', '/alternatives/', '/best-medieval-browser-rpgs/', '/alternatives/tanoth/'];
const OUT = 'report/verify_public';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync('build/shots_verify', { recursive: true });

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-US' });

const shim = `
  window.GM_getValue = (k, d) => { try { const v = localStorage.getItem('gm:' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  window.GM_setValue = (k, v) => { try { localStorage.setItem('gm:' + k, JSON.stringify(v)); } catch (e) {} };
  window.GM_registerMenuCommand = (name, fn) => { (window.__menu = window.__menu || []).push({ name, fn }); return (window.__menu.length); };
  window.GM_unregisterMenuCommand = () => {};
`;
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + String(e).slice(0, 200)));
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });
await page.addInitScript({ content: shim + '\n' + script });

const ALLOW = ['Vaelorath', 'GP', 'HP', 'XP', 'VIP', 'AP', 'PvP', 'PvE', 'Lv.', 'ID', 'UID', 'IP', 'PWA', 'GDPR', 'EU', 'VAT', 'Tebex', 'Limited', 'Google', 'PayPal', 'Discord', 'Reddit', 'itch.io', 'BG', 'EN', 'CC', 'BY', 'PBBG', 'PBBGs', 'RPG', 'RPGs', 'OK', 'AI', 'URL', 'PDF', 'FAQ', 'Sofia', 'RTP', 'Tanoth', 'Gladiatus', 'BiteFight', 'BattleKnight', 'Shakes', 'Fidget', 'Elethor', 'RuneScape', 'Melvor', 'Idle', 'TokenLordsRPG', 'Gameforge', 'Fallen', 'Sword', 'Idlescape', 'Hero', 'Zero', 'Torn', 'Donuts', 'Hellstone', 'Hellstones', 'Rubies', 'Ruby', 'Mushrooms', 'Bloodstones', 'support', 'vaelorath.com', 'OAuth', 'netcup', 'GmbH', 'localStorage', 'deviceHash', 'data-deletion', 'Gems', 'Play', 'Free', 'Vaelorath', 'Classic', 'Browser', 'Alternatives', 'Best', 'Games', 'Like', 'Medieval', 'Updated', 'December', 'Persistent', 'Game', 'Directory', 'QUICK', 'ANSWER', 'Top', 'Guides', 'Guide', 'More', 'UX', 'UI', 'MMORPG', 'PVP', 'PVE'];
function residual(text) {
  const out = [];
  const t = text.replace(/\s+/g, ' ');
  // Latin word sequences of 2+ letters
  const re = /[A-Za-z][A-Za-z'’.-]*(?:\s+[A-Za-z][A-Za-z'’.-]*)*/g;
  let m;
  while ((m = re.exec(t))) {
    const w = m[0].trim();
    if (w.length < 2) continue;
    const toks = w.split(/\s+/).filter(x => /[A-Za-z]{2}/.test(x));
    const bad = toks.filter(x => !ALLOW.includes(x.replace(/[’']s$/, '')) && !ALLOW.includes(x));
    if (bad.length) out.push(w);
  }
  return [...new Set(out)];
}

const report = [];
for (const rt of ROUTES) {
  errors.length = 0;
  try {
    await page.goto('https://vaelorath.com' + rt, { waitUntil: 'networkidle', timeout: 45000 });
    await page.waitForTimeout(1500);
    const acc = page.getByRole('button', { name: /Accept All/i });
    if (await acc.count()) { await acc.first().click().catch(() => { }); await page.waitForTimeout(300); }
    await page.waitForTimeout(800);
    const zh = await page.evaluate(() => ({ title: document.title, text: document.body.innerText, lang: window.__vaelorathZH && window.__vaelorathZH.lang, dict: window.__vaelorathZH && window.__vaelorathZH.dictSize, version: window.__vaelorathZH && window.__vaelorathZH.version, menu: (window.__menu || []).map(x => x.name) }));
    const slug = rt.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home';
    await page.screenshot({ path: `${OUT}/${slug}_zh.png` });
    const res = residual(zh.text);
    // toggle to EN and compare with untouched baseline
    const enText = await page.evaluate(() => { window.__vaelorathZH.setLang('en'); return document.body.innerText; });
    await page.waitForTimeout(300);
    const enTitle = await page.title();
    // back to ZH
    const zhAgain = await page.evaluate(() => { window.__vaelorathZH.setLang('zh'); return document.body.innerText; });
    const baseFile = `build/public/${slug}.json`;
    let baseMatch = null;
    if (fs.existsSync(baseFile)) { const base = JSON.parse(fs.readFileSync(baseFile, 'utf8')); baseMatch = (base.text.replace(/\s+/g, ' ').trim() === enText.replace(/\s+/g, ' ').trim()); }
    report.push({ route: rt, zhChars: zh.text.length, lang: zh.lang, version: zh.version, dict: zh.dict, menu: zh.menu, residual: res, enRestoredMatchesBaseline: baseMatch, enTitle, zhRoundtrip: zhAgain === zh.text, errors: [...errors] });
    console.log(rt, '| zh chars', zh.text.length, '| residual', res.length, '| en==baseline', baseMatch, '| roundtrip', zhAgain === zh.text, '| errors', errors.length);
  } catch (e) {
    console.log(rt, 'ERR', e.message.slice(0, 120));
    report.push({ route: rt, error: e.message.slice(0, 200) });
  }
}
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
console.log('done');
