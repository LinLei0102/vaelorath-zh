// Synthetic DOM test for the overlay engine: coverage, template interpolation, splitting, toggle, dynamic updates.
import { chromium } from 'playwright';
import fs from 'node:fs';

const script = fs.readFileSync('vaelorath-zh.user.js', 'utf8');
const dict = JSON.parse(fs.readFileSync('dict/zh.json', 'utf8'));

// build sample instances for each dictionary entry
const samples = [];
for (const [en, zh] of Object.entries(dict)) {
  let s = en;
  let i = 0;
  s = s.replace(/\{[A-Za-z0-9_]+\}/g, () => String(10 + (i++)));
  s = s.replace(/\$\{[^}]+\}/g, () => 'X' + (i++));
  samples.push({ en, zh, sample: s, tpl: /\{[A-Za-z0-9_]+\}|\$\{/.test(en), hasCjk: /[\u3400-\u9fff]/.test(zh) });
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>dom test</title></head><body>
<div id="exact"></div><div id="tpl"></div><div id="split"></div><div id="dyn"></div>
</body></html>`;

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent(html);
// Create DOM entries BEFORE injecting the script (simulating SSR/first paint), then inject.
await page.evaluate((samples) => {
  const ex = document.getElementById('exact'), tp = document.getElementById('tpl'), sp = document.getElementById('split');
  window.__samples = samples;
  samples.forEach((s, idx) => {
    const d = document.createElement('div'); d.className = 's'; d.dataset.idx = idx; d.textContent = s.sample;
    (s.tpl ? tp : ex).appendChild(d);
  });
  // split-node cases: split template sample at 3 positions into multiple text nodes inside a single element (no element children)
  samples.forEach((s, idx) => {
    if (!s.tpl) return;
    const d = document.createElement('div'); d.className = 'pf'; d.dataset.idx = idx;
    const a = Math.floor(s.sample.length * 0.3), b = Math.floor(s.sample.length * 0.65);
    d.appendChild(document.createTextNode(s.sample.slice(0, a)));
    d.appendChild(document.createTextNode(s.sample.slice(a, b)));
    d.appendChild(document.createTextNode(s.sample.slice(b)));
    sp.appendChild(d);
  });
}, samples);

const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
await page.addScriptTag({ content: `window.GM_registerMenuCommand=function(n,f){ (window.__menu=window.__menu||[]).push({n,f}); return window.__menu.length; }; window.GM_unregisterMenuCommand=function(){}; window.GM_getValue=function(k,d){return d}; window.GM_setValue=function(){};\n` + script });
await page.waitForTimeout(600);

const res = await page.evaluate(() => {
  const out = { exact: { total: 0, ok: 0, bad: [] }, tpl: { total: 0, ok: 0, bad: [] }, split: { total: 0, ok: 0, bad: [] } };
  const api = window.__vaelorathZH;
  const check = (sel, key) => {
    document.querySelectorAll(sel).forEach(el => {
      const s = window.__samples[+el.dataset.idx];
      out[key].total++;
      const expect = api.translate(s.sample);
      const got = el.textContent;
      if (got === expect && (/[\u3400-\u9fff]/.test(got) || !/[\u3400-\u9fff]/.test(expect))) out[key].ok++;
      else if (out[key].bad.length < 15) out[key].bad.push({ idx: +el.dataset.idx, en: s.sample.slice(0, 90), expect, got: got.slice(0, 90) });
    });
  };
  check('#exact .s', 'exact'); check('#tpl .s', 'tpl'); check('#split .pf', 'split');
  out.lang = api.lang; out.version = api.version; out.dictSize = api.dictSize; out.tplCount = api.templateCount; out.menu = (window.__menu || []).map(x => x.n);
  return out;
});
console.log('lang', res.lang, 'version', res.version, 'dict', res.dictSize, 'tpl', res.tplCount, 'menu', res.menu);
for (const k of ['exact', 'tpl', 'split']) console.log(k, res[k].ok + '/' + res[k].total, res[k].bad.slice(0, 6));

// toggle to English → every element must equal its original sample verbatim
const enCheck = await page.evaluate(() => {
  window.__vaelorathZH.setLang('en');
  let total = 0, ok = 0, bad = [];
  document.querySelectorAll('.s, .pf').forEach(el => {
    const s = window.__samples[+el.dataset.idx]; total++;
    if (el.textContent === s.sample) ok++; else if (bad.length < 8) bad.push({ en: s.sample.slice(0, 70), got: el.textContent.slice(0, 70) });
  });
  return { total, ok, bad, title: document.title };
});
console.log('EN restore', enCheck.ok + '/' + enCheck.total, enCheck.bad);

// toggle back to zh
const zhCheck = await page.evaluate(() => {
  const api = window.__vaelorathZH;
  if (api.lang !== 'zh') api.setLang('zh');
  let total = 0, ok = 0; const bad = [];
  document.querySelectorAll('.s, .pf').forEach(el => {
    const s = window.__samples[+el.dataset.idx];
    const expect = api.translate(s.sample);
    total++;
    if (el.textContent === expect) ok++; else if (bad.length < 12) bad.push({ en: s.sample.slice(0, 60), got: el.textContent.slice(0, 60), expect: expect.slice(0, 60) });
  });
  return { total, ok, bad };
});
console.log('ZH re-apply', zhCheck.ok + '/' + zhCheck.total, zhCheck.bad);

// dynamic updates: plain text node replaced + React-like split update
const dyn = await page.evaluate(async () => {
  const dyn = document.getElementById('dyn');
  const d1 = document.createElement('div'); d1.textContent = 'Claim Reward'; dyn.appendChild(d1);
  await new Promise(r => setTimeout(r, 80));
  const afterAdd = d1.textContent;
  // change textContent (React-style recreate): should retranslate
  d1.textContent = 'Collect Reward';
  await new Promise(r => setTimeout(r, 80));
  const afterChange = d1.textContent;
  // split nodes created then updated separately
  const d2 = document.createElement('div'); d2.appendChild(document.createTextNode('Claim ')); d2.appendChild(document.createTextNode('Reward')); dyn.appendChild(d2);
  await new Promise(r => setTimeout(r, 80));
  const afterSplit = d2.textContent;
  return { afterAdd, afterChange, afterSplit };
});
console.log('dynamic', dyn);
console.log('errors', errors);

const pass = res.exact.ok === res.exact.total && res.tpl.ok === res.tpl.total && res.split.ok === res.split.total && enCheck.ok === enCheck.total && (zhCheck.ok === zhCheck.total) && dyn.afterAdd === dict['Claim Reward'] && dyn.afterChange === dict['Collect Reward'];
fs.writeFileSync('build/dom_test_report.json', JSON.stringify({ res, enCheck, zhCheck, dyn, errors, pass }, null, 1));
await browser.close();
console.log(pass ? 'DOM TEST PASS' : 'DOM TEST FAIL');
process.exit(pass ? 0 : 1);
