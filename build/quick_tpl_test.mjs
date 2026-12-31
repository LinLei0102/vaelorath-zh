import { chromium } from 'playwright';
import fs from 'node:fs';
const script = fs.readFileSync('vaelorath-zh.user.js', 'utf8');
const dict = JSON.parse(fs.readFileSync('dict/zh.json', 'utf8'));
const key = Object.keys(dict).find(k => /^Rare Mutations/.test(k));
// simulate evaluated English with numbers
let enEval = key.replace(/\$\{[^}]+\}/g, '75');
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body><div id="a"></div><div id="b"></div></body></html>');
await page.addScriptTag({ content: 'window.GM_registerMenuCommand=function(){};window.GM_unregisterMenuCommand=function(){};window.GM_getValue=function(k,d){return d};window.GM_setValue=function(){};\n' + script });
const res = await page.evaluate(({key, enEval, zh}) => {
  const tr = window.__vaelorathZH.translate;
  return { rawKey: tr(key).slice(0, 200), evalEn: tr(enEval).slice(0, 200), zhLen: zh.length };
}, { key, enEval, zh: dict[key] });
console.log('RAW KEY ->', JSON.stringify(res.rawKey));
console.log('EVAL EN ->', JSON.stringify(res.evalEn));
await browser.close();
