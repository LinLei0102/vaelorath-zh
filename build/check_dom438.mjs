// 用真实 DOM 反馈清单（438 条）+ 引擎新增能力回归测试
import { chromium } from 'playwright';
import fs from 'node:fs';

const script = fs.readFileSync('vaelorath-zh.user.js', 'utf8');
const arr = JSON.parse(fs.readFileSync('build/missing_dom_input.json', 'utf8'));
const dict = JSON.parse(fs.readFileSync('dict/zh.json', 'utf8'));

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>');
await page.addScriptTag({ content: 'window.GM_registerMenuCommand=function(){};window.GM_unregisterMenuCommand=function(){};window.GM_getValue=function(k,d){return d};window.GM_setValue=function(){};\n' + script });

const res = await page.evaluate((arr) => {
  const tr = window.__vaelorathZH.translate;
  return arr.map(s => [s, tr(s)]);
}, arr);

const unchanged = res.filter(([s, o]) => o === s);
const changed = res.filter(([s, o]) => o !== s);
console.log('total', res.length, 'changed', changed.length, 'unchanged', unchanged.length);

// 片段测试：对含 Tn token 的词条，按 token 切开，逐段喂给 translate，验证每段均能翻译
const tokRe = /(🪙|💎|🔮|\[GOLD\]|\[GEM\]|\[SHARD\])/g;
const tokEnts = Object.keys(dict).filter(k => { tokRe.lastIndex = 0; return tokRe.test(k); });
const samples = [];
for (const k of tokEnts) {
  const segs = k.split(tokRe);
  segs.forEach((s, i) => { if (i % 2 === 0 && s.trim().length >= 4) samples.push([k, s]); });
}
const fragRes = await page.evaluate((samples) => {
  const tr = window.__vaelorathZH.translate;
  return samples.map(([k, s]) => [k, s, tr(s)]);
}, samples);
const fragFail = fragRes.filter(([k, s, o]) => o === s);
console.log('token-fragment samples', fragRes.length, 'untranslated', fragFail.length);
fragFail.slice(0, 30).forEach(([k, s, o]) => console.log('  FRAG MISS:', JSON.stringify(s).slice(0, 110)));
console.log('--- sample fragment translations ---');
fragRes.filter(([k, s, o]) => o !== s).slice(0, 24).forEach(([k, s, o]) => console.log('  ', JSON.stringify(s).slice(0, 70), '=>', JSON.stringify(o).slice(0, 90)));

console.log('\n--- unchanged (needs triage) ---');
unchanged.forEach(([s]) => console.log(JSON.stringify(s)));
fs.writeFileSync('build/dom_fix_result.json', JSON.stringify({ changed: changed.length, unchanged: unchanged.map(x => x[0]), fragSamples: fragRes.length, fragFail: fragFail.map(x => x[1]) }, null, 1));
await browser.close();
