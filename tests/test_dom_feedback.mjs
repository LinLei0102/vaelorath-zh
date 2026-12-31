// 真实 DOM 反馈回归测试：${...} 模板、占位符递归翻译、Tn 图标片段、装备名/任务名组合、多句拼接、数字规则、meta content
import { chromium } from 'playwright';
import fs from 'node:fs';

const script = fs.readFileSync('vaelorath-zh.user.js', 'utf8');
const dict = JSON.parse(fs.readFileSync('dict/zh.json', 'utf8'));

function evalKey(prefix) {
  const k = Object.keys(dict).find(k => k.startsWith(prefix));
  return k.replace(/\$\{[^}]+\}/g, '75');
}

const cases = [
  // [输入英文, 期望包含中文片段]
  [evalKey('Rare Mutations (max 1 per newborn)'), ['稀有变异', '75%', '熔岩变异']],
  ['{name} slew the Floor {floor} boss — {boss}!'.replace('{name}', 'Bramwell').replace('{floor}', '30').replace('{boss}', 'Royal Golden Hornet Queen'), ['黄金蜂后', 'Bramwell', '30']],
  ['Earned for your first victory, my lord: 7 days of VIP, 200 Adventure Points, and 150 Gold — claim it now!', ['我的领主', '首胜']],
  ['Rare Blackened Sapphire Silver Ring', ['稀有', '熏黑', '蓝宝石银戒']],
  ['Uncommon Shadow Bound Wood Totem', ['精良', '暗影', '缚木图腾']],
  ['Common Tempered Nasal Helm', ['普通', '淬火', '鼻梁']],
  ['Exterminate Twin-Headed Cave Serpent inside Bone Hollow', ['白骨', '剿灭', '双首洞穴毒蛇']],
  ['Corner Deadwood Briar Leshy in Wraithmoor Woods', ['幽魂', '围困', '枯木荆棘林妖']],
  ['Ambush Crooked Night Hag at Gallow’s Ridge', ['山脊', '伏击', '佝偻夜巫']],
  ['Worn by roadside skirmishes, yet dependable in the hands of a bold mercenary. A mystic band that channels latent power into its wearer.', ['路边遭遇战', '神秘的指环']],
  ['hit for 23', ['造成 23 点伤害']],
  ['Base: 13 · Gear: +6', ['基础：13', '装备：+6']],
  ['-2 (headwind)', ['-2（逆风）']],
  ['Arcane Strike 1', ['奥术打击 1']],
  ['Field Pony (-10% time)', ['原野小马', '时间 -10%']],
  ['Forging succeeded! Item is now +1!', ['锻造成功', '+1']],
  ['Common: 44% · Uncommon: 56%', ['普通：44%', '精良：56%']],
  ['Uncommon: 100%', ['精良：100%']],
  ['· Jackpot', ['大奖']],
  ['VIP + BP', ['VIP 与战令']],
  ['+200 Gold + 10 Arcane Shards', ['+200 金币', '10 奥术碎片']],
  // 凛冬围攻 · 投石车结算（运行时拼接 + canvas 浮动标签）
  ['❄️ HIT! +400 · +147 Gold · +2 Gems · 🔥 Combo x3!', ['命中！+400', '+147 金币', '+2 血钻', '连击 x3']],
  ['📈 OVERSHOT! · 🔥 Combo x2!', ['太远了', '连击 x2']],
  ['🎯 BULLSEYE! +900', ['正中靶心', '+900']],
  ['OVERSHOT!', ['太远了']],
  ['Last shot: 89.4% (overshot)', ['上一投', '89.4%', '过远']],
  ['Last shot: 12% (short)', ['上一投', '12%', '偏近']],
];

const metaDesc = 'Play Vaelorath free in your browser — instant guest play. Breed War Beasts with genetics & mutations, conquer dungeons, slay World Dragons & fight PvP.';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
await page.setContent(`<!doctype html><html><head><meta charset="utf-8">
<meta name="description" content="${metaDesc}">
<meta property="og:title" content="Vaelorath Dark Fantasy Browser RPG">
<title>Vaelorath — Dark Fantasy Browser RPG &amp; War Beast Breeding</title></head>
<body><div id="root"></div></body></html>`);

// 在引擎加载前给 fillText 装探针：引擎会包装它，探针收到的是引擎翻译后的入参
await page.evaluate(() => {
  window.__canvasCalls = [];
  const orig = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, ...rest) {
    window.__canvasCalls.push(t);
    return orig.call(this, t, ...rest);
  };
});

await page.addScriptTag({ content: 'window.GM_registerMenuCommand=function(){};window.GM_unregisterMenuCommand=function(){};window.GM_getValue=function(k,d){return d};window.GM_setValue=function(){};\n' + script });

// 注入反馈清单里的真实文本节点（含 Tn 图标元素切分场景）
await page.evaluate(({ cases, tokKeys }) => {
  const root = document.getElementById('root');
  cases.forEach(([text]) => {
    const d = document.createElement('div'); d.className = 'case'; d.textContent = text; root.appendChild(d);
  });
  // Tn 图标切分：每段文本节点之间夹图标元素
  const fragTargets = [
    'Daily Bounties, Battle Pass & 7-Day Streak: Complete the 3 Daily Bounties in the Tavern for bonus Gold, ⏳ Beast Aging Points (+1/+2/+1), and ⭐ Battle Pass points (which unlock tiers along the 20-tier monthly Royal Battle Pass track, up to 700/day). Claim your 7-Day Streak calendar reward (Day 7 awards +2',
    ', +10 ⏳ Aging Points, +50',
    ' Shards & +250 ⭐ Battle Pass!). Nightly resets for Adventure Points, Merchant stock, Arena attacks, and Beast aging occur automatically at 00:00 UTC with live countdowns.',
  ];
  const fd = document.createElement('div'); fd.id = 'frag';
  fragTargets.forEach((t, i) => { fd.appendChild(document.createTextNode(t)); if (i < fragTargets.length - 1) { const s = document.createElement('span'); s.className = 'tn-icon'; s.textContent = '💎'; fd.appendChild(s); } });
  root.appendChild(fd);
}, { cases });

await page.waitForTimeout(500);

const res = await page.evaluate((cases) => {
  const nodes = [...document.querySelectorAll('.case')];
  const out = nodes.map((n, i) => ({ en: cases[i][0], zh: n.textContent }));
  const frag = [...document.getElementById('frag').childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue);
  return {
    out,
    frag,
    metaDesc: document.querySelector('meta[name=description]').content,
    ogTitle: document.querySelector('meta[property="og:title"]').content,
    title: document.title,
    api: { version: window.__vaelorathZH.version, dict: window.__vaelorathZH.dictSize, tpl: window.__vaelorathZH.templateCount },
  };
}, cases);

let fail = 0;
for (const [i, r] of res.out.entries()) {
  const wants = cases[i][1];
  const ok = wants.every(w => r.zh.includes(w)) && !/\$\{/.test(r.zh);
  if (!ok) { fail++; console.log('FAIL', JSON.stringify(r.en).slice(0, 70), '=>', JSON.stringify(r.zh).slice(0, 140), 'wants', wants.join('|')); }
}
console.log('cases', cases.length, 'fail', fail);
res.frag.forEach((t, i) => console.log('frag' + i, JSON.stringify(t).slice(0, 110)));
console.log('meta description:', JSON.stringify(res.metaDesc).slice(0, 90));
console.log('og:title:', JSON.stringify(res.ogTitle));

// canvas fillText 覆盖：中文绘制译文、切英文后原样透传
const canvasOut = await page.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 40; document.body.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.fillText('❄️ HIT! +400 · +147 Gold · +2 Gems · 🔥 Combo x3!', 10, 20);
  ctx.fillText('📈 OVERSHOT!', 10, 30);
  const zh = window.__canvasCalls.slice();
  window.__vaelorathZH.setLang('en');
  ctx.fillText('📈 OVERSHOT!', 10, 30);
  const en = window.__canvasCalls.slice(-1);
  window.__vaelorathZH.setLang('zh');
  return { zh, en };
});
const canvasOk = canvasOut.zh[0].includes('命中！+400') && canvasOut.zh[0].includes('+147 金币') && canvasOut.zh[1] === '📈 太远了！' && canvasOut.en[0] === '📈 OVERSHOT!';
if (!canvasOk) fail++;
console.log('canvas fillText:', JSON.stringify(canvasOut).slice(0, 180), canvasOk ? 'OK' : 'FAIL');
console.log('title:', JSON.stringify(res.title));
console.log('api:', JSON.stringify(res.api));

// 切换英文逐字还原
const restored = await page.evaluate(({ cases, fragOrig }) => {
  window.__vaelorathZH.setLang('en');
  return {
    restored: [...document.querySelectorAll('.case')].map((n, i) => n.textContent === cases[i][0]),
    frag: [...document.getElementById('frag').childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue),
    meta: document.querySelector('meta[name=description]').content,
  };
}, { cases, fragOrig: [] });
console.log('EN restore cases:', restored.restored.filter(Boolean).length + '/' + restored.restored.length, 'meta ok:', restored.meta === metaDesc);

const applyAgain = await page.evaluate(() => { window.__vaelorathZH.setLang('zh'); return document.querySelector('.case').textContent; });
console.log('ZH re-apply:', JSON.stringify(applyAgain).slice(0, 60));
console.log('errors:', JSON.stringify(errors));

const pass = fail === 0 && errors.length === 0 && restored.restored.every(Boolean) && restored.meta === metaDesc;
console.log(pass ? 'DOM FEEDBACK TEST PASS' : 'DOM FEEDBACK TEST FAIL');
await browser.close();
process.exit(pass ? 0 : 1);
