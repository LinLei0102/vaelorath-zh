// Vaelorath 汉化覆盖层引擎（路线 O：运行时 DOM 覆盖，React/Vite SPA 安全版）
// 只改文本节点 nodeValue 与少量属性，不重建任何节点；中英切换逐字还原。
(function () {
  'use strict';

  var PAGE = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
  if (PAGE.__vaelorathZH && PAGE.__vaelorathZH.__engine) return;

  var VERSION = '__VZH_VERSION__';
  var LANG_KEY = 'vaelorath_zh_lang';
  var RAW = /*__VZH_DICT__*/{};

  // ---------- 语言状态 ----------
  function readLang() {
    try {
      var v = (typeof GM_getValue === 'function') ? GM_getValue(LANG_KEY, null) : null;
      if (v !== 'en' && v !== 'zh') v = PAGE.localStorage ? PAGE.localStorage.getItem(LANG_KEY) : null;
      return v === 'en' ? 'en' : 'zh';
    } catch (e) { return 'zh'; }
  }
  function writeLang(v) {
    v = v === 'en' ? 'en' : 'zh';
    try { if (typeof GM_setValue === 'function') GM_setValue(LANG_KEY, v); } catch (e) {}
    try { if (PAGE.localStorage) PAGE.localStorage.setItem(LANG_KEY, v); } catch (e) {}
    LANG = v;
  }
  var LANG = readLang();

  // ---------- 文本归一化 ----------
  var ZW = /[\u200b-\u200f\u202a-\u202e\ufeff\u2060]/g;
  var QUOTES = /[\u2018\u2019\u201a\u201b\u2032]/g;   // ’ → '
  var DQUOTES = /[\u201c\u201d\u201e\u2033]/g;        // “ ” → "
  function norm(s) {
    return s.replace(ZW, '').replace(/\u00a0/g, ' ').replace(QUOTES, "'").replace(DQUOTES, '"').replace(/\s+/g, ' ').trim();
  }

  // ---------- 词典构建 ----------
  var DICT = Object.create(null);          // normalized en -> zh (无占位符精确项)
  var TPL = [];                             // [regex, zhParts, groupNames]
  var KEYS = Object.create(null);           // 归一化后英文原文 → 展示原文（用于统计）
  var RAW_COUNT = 0;

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function compileTemplate(en, zh) {
    // 占位符：{name} 或 ${...}；同名 {name} 复用同一捕获组（一致匹配）
    var re = '^';
    var names = [];      // 按捕获组顺序：{key, type}
    var used = Object.create(null);
    var i = 0;
    var rx = /\{[A-Za-z0-9_]+\}|\$\{[^{}]*\}?/g;
    var m;
    while ((m = rx.exec(en))) {
      re += escRe(norm(en.slice(i, m.index)));
      var tok = m[0];
      var gid = 'g' + names.length;
      names.push({ key: tok, g: gid });
      re += '(?<' + gid + '>.+?)';
      i = m.index + tok.length;
    }
    re += escRe(norm(en.slice(i))) + '$';
    // 防误吞：占位符之外的固定文本太少（如 "{n}d"、"${a} ${b}"）的模板不做正则，避免匹配任意文本
    var literal = en.replace(rx, '');
    if (literal.replace(/[^A-Za-z]/g, '').length < 2 && literal.trim().length < 5) return null;
    // 构造替换：把 zh 里的占位符换成对应捕获组
    var out = '';
    var j = 0, mm;
    rx.lastIndex = 0;
    while ((mm = rx.exec(zh))) {
      out += zh.slice(j, mm.index).replace(/\$/g, '$$$$');
      var t = mm[0];
      var hit = null;
      // 占位符统一按原文 token 查找（{name} 与 ${...} 都走这里；修复 ${...} 未被替换导致输出字面量的问题）
      for (var k = 0; k < names.length; k++) if (names[k].key === t) { hit = names[k]; break; }
      if (hit) out += '\u0000' + names.indexOf(hit) + '\u0000';
      else out += t.replace(/\$/g, '$$$$');
      j = mm.index + t.length;
    }
    out += zh.slice(j).replace(/\$/g, '$$$$');
    var parts = out.split(/\u0000(\d+)\u0000/); // 偶数位文本，奇数位组下标
    var regex;
    try { regex = new RegExp(re, 's'); } catch (e) { return null; }
    return { re: regex, parts: parts, len: en.length };
  }

  function buildDict(raw) {
    var keys = Object.keys(raw);
    RAW_COUNT = keys.length;
    // 先精确项，再模板（按原文长度降序）
    var tplSrc = [];
    for (var i = 0; i < keys.length; i++) {
      var en = keys[i], zh = raw[en];
      if (typeof zh !== 'string' || !zh) continue;
      var n = norm(en);
      if (!n) continue;
      KEYS[n] = en;
      if (/\{[A-Za-z0-9_]+\}|\$\{/.test(en)) {
        var t = compileTemplate(en, zh);
        if (t) { tplSrc.push(t); DICT[n] = zh; } // 弱模板（纯占位符）不进词典，避免误吞任意文本
      } else {
        DICT[n] = zh;
      }
    }
    tplSrc.sort(function (a, b) { return b.len - a.len; });
    TPL = tplSrc;
  }
  buildDict(RAW);

  // ---------- Tn 图标切分片段词典 ----------
  // 游戏用 Tn 组件按 🪙/💎/🔮/[GOLD]/[GEM]/[SHARD] 把整段文案切成多个文本节点 + 图标元素。
  // 对含这些 token 的词条，按 token 对齐把译文切成同构片段，片段文本节点可直接命中。
  var TnRx = /(🪙|💎|🔮|\[GOLD\]|\[GEM\]|\[SHARD\])/g;
  var TnZh = { '🪙': '🪙', '💎': '💎', '🔮': '🔮', '[GOLD]': '金币', '[GEM]': '血钻', '[SHARD]': '奥术碎片' };
  var FRAG = Object.create(null);
  var FRAG_COUNT = 0;
  (function buildFrag() {
    var keys = Object.keys(RAW), i;
    for (i = 0; i < keys.length; i++) {
      var en = keys[i], zh = RAW[keys[i]];
      if (!en || !zh || typeof zh !== 'string') continue;
      TnRx.lastIndex = 0;
      if (!TnRx.test(en)) continue;
      var enSegs = en.split(TnRx);
      var toks = [], mm;
      TnRx.lastIndex = 0;
      while ((mm = TnRx.exec(en))) toks.push(mm[1]);
      var zhSegs = [], cur = 0, ok = true;
      for (var k = 0; k < toks.length; k++) {
        var rep = TnZh[toks[k]] || toks[k];
        var pos = zh.indexOf(rep, cur);
        if (pos < 0) { ok = false; break; }
        zhSegs.push(zh.slice(cur, pos));
        cur = pos + rep.length;
      }
      if (!ok) continue;
      zhSegs.push(zh.slice(cur));
      for (var g = 0; g < zhSegs.length; g++) {
        var es = norm(enSegs[g * 2]);
        if (es.length < 4 || !/[A-Za-z]{2,}/.test(es)) continue;
        var zs = zhSegs[g].replace(/^\s+|\s+$/g, '');
        if (!zs) continue;
        if (FRAG[es] == null) { FRAG[es] = zs; FRAG_COUNT++; }
      }
    }
  })();

  // 任务地点短语（译文中已收录的 "in/at/inside ..." 地点后缀），按长度降序供任务标题规则匹配
  var BIOMES = [];
  (function () {
    var rePre = /^(near|in|at|inside|beneath|around|behind|on|by|among|within|under|from|across|along|through|into|outside|over|above|during|deep) /;
    for (var k in DICT) {
      if (k.length < 48 && rePre.test(k) && DICT[k]) BIOMES.push(k);
    }
    BIOMES.sort(function (a, b) { return b.length - a.length; });
  })();

  // 装备名 = [稀有度] 词缀 基础名（词缀池 zy 38 个），基础名本身是词典条目
  var RARITY = { Common: '普通', Uncommon: '精良', Rare: '稀有', Epic: '史诗', Ancient: '远古', Mythic: '神话', Legendary: '传说' };
  var ITEM_PREFIX = {
    Worn: '磨损', Rusty: '锈蚀', Iron: '铁制', Tempered: '淬火', Blackened: '熏黑', Crimson: '猩红', Shadow: '暗影',
    Runed: '符文', Obsidian: '黑曜石', Dread: '恐惧', Vicious: '凶戾', Gilded: '镀金', Cursed: '诅咒', Sanguine: '鲜血',
    Frostforged: '霜铸', Ashen: '灰烬', Nether: '虚空', Merciless: '无情', Hallowed: '神圣', Abyssal: '深渊',
    Ancient: '远古', Blighted: '枯萎', Wraithbone: '魂骨', Solar: '烈日', Infernal: '炼狱', Stormforged: '风暴铸就',
    Valkyrie: '女武神', Dire: '凶暴', Spectral: '幽魂', Phantom: '幻影', Executioner: '刽子手', Marauder: '掠夺者',
    Warden: '守望者', Vanguard: '先锋', Sentinel: '哨兵', Berserker: '狂战士', Archon: '执政', Sovereign: '君主'
  };
  // 冒险任务标题 = 动词 怪物名 地点短语（动词池 kx 20 个）
  var QUEST_VERB = {
    Hunt: '追猎', Purge: '清剿', Ambush: '伏击', Track: '追踪', Slay: '斩杀', Cleanse: '净化', Investigate: '调查',
    Destroy: '摧毁', Banish: '驱逐', Raid: '突袭', Exterminate: '剿灭', Intercept: '拦截', Crush: '碾碎', Break: '破除',
    Silence: '平息', Scout: '侦察', Shatter: '击碎', 'Defend against': '抵御', Corner: '围困', Eradicate: '根除'
  };

  // ---------- 数字/动态规则（词典之外，处理运行时拼出来的文本） ----------
  var NUM = '([0-9][0-9.,]*[kmbKMB]?)';
  var RULES = [
    [new RegExp('^\\+' + NUM + '% Combat Stats \\(STR/DEX/INT\\)$'), function (m, a) { return '+' + a + '% 战斗属性（力量/敏捷/智力）'; }],
    [new RegExp('^' + NUM + ' Max Members · \\+' + NUM + '% Max HP$'), function (m, a, b) { return a + ' 名成员上限 · +' + b + '% 最大生命'; }],
    [new RegExp('^\\+' + NUM + ' Newborn GP Bonus · Clan Affix$'), function (m, a) { return '新生后代 GP 加成 +' + a + ' · 氏族词缀'; }],
    [new RegExp('^\\+' + NUM + '% Forge Success Rate$'), function (m, a) { return '锻造成功率 +' + a + '%'; }],
    [new RegExp('^\\+' + NUM + ' Max Adventure Points$'), function (m, a) { return '最大冒险点数 +' + a; }],
    [/^Lv\.?\s*(\d+)$/, function (m, a) { return 'Lv.' + a; }],
    [/^hit for (\d+)$/, function (m, a) { return '造成 ' + a + ' 点伤害'; }],
    [/^Base: (\d+) · Gear: \+(\d+)$/, function (m, a, b) { return '基础：' + a + ' · 装备：+' + b; }],
    [/^-(\d+) \(headwind\)$/, function (m, a) { return '-' + a + '（逆风）'; }],
    [/^Arcane Strike (\d+)$/, function (m, a) { return '奥术打击 ' + a; }],
    [/^(.+?) \(([+-]?\d+%) time\)$/, function (m, a, b) { return trSub(a) + '（时间 ' + b + '）'; }],
    [/^Forging succeeded! Item is now \+(\d+)!$/, function (m, a) { return '锻造成功！物品已强化至 +' + a + '！'; }],
    [/^(Common|Uncommon|Rare|Epic|Ancient|Mythic):? (\d+%)$/, function (m, a, b) { return (RARITY[a] || a) + '：' + b; }],
    [/^\+(\d+) Gold \+ (\d+) Arcane Shards$/, function (m, a, b) { return '+' + a + ' 金币 + ' + b + ' 奥术碎片'; }],
    [/^VIP \+ BP$/, function () { return 'VIP 与战令'; }],
    // 凛冬围攻 · 投石车结算（运行时由 JS 拼出的文本；含 canvas 浮动标签）
    [/^(?:📈\s*)?OVERSHOT\s*!$/, function (m) { return (/📈/.test(m) ? '📈 ' : '') + '太远了！'; }],
    [/^(?:📉\s*)?TOO SHORT\s*!$/, function (m) { return (/📉/.test(m) ? '📉 ' : '') + '太近了！'; }],
    [/^(❄\uFE0F?\s*)?HIT\s*!\s*\+(\d+)$/, function (m, pre, a) { return (pre && pre.trim() ? pre.trim() + ' ' : '') + '命中！+' + a; }],
    [/^(🎯\s*)?BULLSEYE\s*!\s*\+(\d+)$/, function (m, pre, a) { return (pre && pre.trim() ? pre.trim() + ' ' : '🎯 ') + '正中靶心！+' + a; }],
    [/^\+(\d+) Gold$/, function (m, a) { return '+' + a + ' 金币'; }],
    [/^\+(\d+) (?:Arcane )?Shards$/, function (m, a) { return '+' + a + ' 奥术碎片'; }],
    [/^\+(\d+) Gems$/, function (m, a) { return '+' + a + ' 血钻'; }],
    [/^(🔥\s*)?Combo x(\d+)\s*!$/, function (m, pre, a) { return (pre && pre.trim() ? pre.trim() + ' ' : '🔥 ') + '连击 x' + a + '！'; }],
    [/^Last shot: (\d+(?:\.\d+)?)% \(short\)$/, function (m, a) { return '上一投：' + a + '%（偏近）'; }],
    [/^Last shot: (\d+(?:\.\d+)?)% \(overshot\)$/, function (m, a) { return '上一投：' + a + '%（过远）'; }],
    [/^Last shot: (\d+(?:\.\d+)?)%$/, function (m, a) { return '上一投：' + a + '%'; }],
    [/^Previous shot: (\d+(?:\.\d+)?)%$/, function (m, a) { return '上一投：' + a + '%'; }]
  ];

  // 复合分隔符：整段翻译失败时按分隔符切分
  var SEPS = [' · ', ' — ', ' – ', ' / '];

  function lookupExact(n) {
    if (DICT[n] != null) return DICT[n];
    return null;
  }
  function lookupFrag(n) {
    if (FRAG[n] != null) return FRAG[n];
    return null;
  }
  function trSub(s, depth) {
    var n2 = norm(s);
    if (!n2 || !/[A-Za-z]/.test(n2)) return s;
    var r = trCore(n2, (depth || 0) + 1);
    return r != null ? r : s;
  }
  function lookupTpl(n, depth) {
    depth = depth || 0;
    for (var i = 0; i < TPL.length; i++) {
      var t = TPL[i];
      var m = t.re.exec(n);
      if (!m) continue;
      var out = '';
      for (var k = 0; k < t.parts.length; k++) {
        if (k % 2 === 0) out += t.parts[k];
        else {
          var gv = m[parseInt(t.parts[k], 10) + 1];
          // 模板字面量在占位符边界会被 norm 去掉空格，捕获组常带首尾空白；统一裁掉避免中文里出现双空格
          gv = gv.replace(/^\s+|\s+$/g, '');
          // 占位符里捕获的动态名称（如 {boss}、{lord}）若本身在词典里，递归翻译
          if (gv && depth < 2 && /[A-Za-z]{2}/.test(gv)) {
            var gzh = trCore(norm(gv), depth + 1);
            if (gzh != null) gv = gzh;
          }
          out += gv;
        }
      }
      return out;
    }
    return null;
  }
  function lookupRules(n) {
    for (var i = 0; i < RULES.length; i++) {
      var m = RULES[i][0].exec(n);
      if (m) return RULES[i][1].apply(null, m);
    }
    return null;
  }
  // 装备名组合：稀有度? + 词缀 + 基础名
  function lookupItem(n, depth) {
    var rar = null, rest = n, r;
    for (r in RARITY) {
      if (n.indexOf(r + ' ') === 0) { rar = RARITY[r]; rest = n.slice(r.length + 1); break; }
    }
    for (var p in ITEM_PREFIX) {
      if (rest.indexOf(p + ' ') !== 0) continue;
      var variant = rest.slice(p.length + 1);
      var vzh = lookupExact(variant);
      if (vzh == null) vzh = lookupTpl(variant, (depth || 0) + 1);
      if (vzh == null) continue;
      return (rar ? rar + '·' : '') + ITEM_PREFIX[p] + vzh;
    }
    if (rar) {
      var v2 = lookupExact(rest);
      if (v2 != null) return rar + '·' + v2;
    }
    return null;
  }
  // 冒险任务标题组合：动词 + 怪物名 + 地点短语
  function lookupQuest(n, depth) {
    for (var v in QUEST_VERB) {
      if (n.indexOf(v + ' ') !== 0) continue;
      var rest = n.slice(v.length + 1);
      for (var b = 0; b < BIOMES.length; b++) {
        var bk = BIOMES[b];
        if (rest.length <= bk.length + 1) continue;
        if (rest.slice(-(bk.length + 1)) !== ' ' + bk) continue;
        var mon = rest.slice(0, -(bk.length + 1));
        var mzh = lookupExact(mon);
        if (mzh == null) mzh = lookupTpl(mon, (depth || 0) + 1);
        if (mzh == null) continue;
        return DICT[bk] + '，' + QUEST_VERB[v] + '「' + mzh + '」';
      }
    }
    return null;
  }
  // 多句拼接（如装备描述 = 词条描述 + 部位描述）：每句都能译才采用
  function lookupSentences(n, depth) {
    if (n.indexOf('. ') < 0) return null;
    var pieces = n.split('. ');
    var outs = [];
    for (var i = 0; i < pieces.length; i++) {
      var last = i === pieces.length - 1;
      var key = last ? pieces[i] : pieces[i] + '.';
      var zh = lookupExact(key);
      if (zh == null) zh = lookupTpl(key, (depth || 0) + 1);
      if (zh == null && last) zh = lookupExact(pieces[i]);
      if (zh == null) return null;
      outs.push(zh);
    }
    return outs.join('');
  }

  function trCore(coreN, depth) {
    depth = depth || 0;
    if (!coreN) return null;
    var out = lookupExact(coreN);
    if (out != null) return out;
    out = lookupTpl(coreN, depth);
    if (out != null) return out;
    out = lookupRules(coreN);
    if (out != null) return out;
    out = lookupFrag(coreN);
    if (out != null) return out;
    if (depth < 2) {
      out = lookupItem(coreN, depth);
      if (out != null) return out;
      out = lookupQuest(coreN, depth);
      if (out != null) return out;
      out = lookupSentences(coreN, depth);
      if (out != null) return out;
      // 前导分隔符（如 "· Jackpot"）
      var leadSep = /^([·•]\s+)/.exec(coreN);
      if (leadSep) {
        out = trCore(coreN.slice(leadSep[1].length), depth + 1);
        if (out != null) return leadSep[1] + out;
      }
    }
    // 复合切分：按分隔符逐段翻译，全部段可译（或为纯数字/符号）才采用
    for (var s = 0; s < SEPS.length; s++) {
      var sep = SEPS[s];
      if (coreN.indexOf(sep) === -1) continue;
      var parts = coreN.split(sep);
      var ok = true, outs = [];
      for (var p = 0; p < parts.length; p++) {
        var seg = parts[p];
        if (!/[A-Za-z]/.test(seg)) { outs.push(seg); continue; }
        if (/^[A-Za-z0-9.]+$/.test(seg) && !DICT[seg]) { ok = false; break; } // 单个英文词（多为专名/单位）无法确认，放弃
        var o = lookupExact(seg);
        if (o == null) o = lookupTpl(seg, depth + 1);
        if (o == null) o = lookupRules(seg);
        if (o == null) o = lookupFrag(seg);
        if (o == null) { ok = false; break; }
        outs.push(o);
      }
      if (ok) { out = outs.join(sep); break; }
    }
    return out;
  }

  // 核心翻译：输入展示文本，输出中文（未命中返回原样）
  function tr(text) {
    if (typeof text !== 'string' || !text) return text;
    var n = norm(text);
    if (!/[A-Za-z]/.test(n)) return text;
    var lead = text.match(/^\s*/)[0], trail = text.slice(lead.length).match(/\s*$/)[0];
    var core = text.slice(lead.length, text.length - trail.length);
    // 统一内部空白（保留首尾）
    var coreN = norm(core);
    var out = trCore(coreN, 0);
    if (out == null || out === coreN) return text;
    return lead + out + trail;
  }

  // ---------- DOM 处理 ----------
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TEXTAREA: 1, CODE: 1, PRE: 1, CANVAS: 1, SVG: 1, MATH: 1 };
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt', 'content'];
  var META_NAMES = /^(description|keywords|og:title|og:description|og:site_name|twitter:title|twitter:description)$/;
  function attrSkipped(el, at) {
    if (at !== 'content') return false;
    if (!el || el.tagName !== 'META') return true;
    var k = (el.getAttribute('name') || el.getAttribute('property') || '').toLowerCase();
    return !META_NAMES.test(k);
  }

  var nodeRec = new WeakMap();   // textNode -> {orig, applied}
  var parentRec = new WeakMap(); // parent element -> {nodes:[], orig:[], applied:[]}
  var attrRec = new WeakMap();   // element -> {attr: {orig, applied}}
  var touchedNodes = [];         // 用于切换英文时回滚
  var touchedParents = [];
  var touchedAttrs = [];
  var titleRec = null;
  var applying = false;

  function hasCjk(s) { return /[\u3400-\u9fff]/.test(s); }
  function hasLatin(s) { return /[A-Za-z]/.test(s); }

  function elSkipped(el) {
    if (!el) return true;
    if (SKIP_TAGS[el.tagName]) return true;
    if (el.isContentEditable) return true;
    if (el.closest && el.closest('script,style,noscript,template,textarea,code,pre,[data-vzh-ui],[contenteditable="true"]')) return true;
    return false;
  }

  function processTextNode(node) {
    var val = node.nodeValue;
    if (!val || !hasLatin(val)) return;
    var rec = nodeRec.get(node);
    if (rec) {
      if (rec.applied === val) return;      // 已是我们写下的译文，保持
      nodeRec.delete(node);                  // React 改写了内容，重新计算
    }
    if (hasCjk(val) && !/[A-Za-z]{2}/.test(val)) return; // 纯中文跳过
    var out = tr(val);
    if (out === val) return;
    node.nodeValue = out;
    nodeRec.set(node, { orig: val, applied: out });
    touchedNodes.push(node);
  }

  function processParentMerged(el) {
    // 仅当元素子节点全是文本节点（无子元素）时尝试整段合译
    if (el.childElementCount !== 0) return false;
    var kids = el.childNodes;
    if (kids.length < 2) return false;
    var rec = parentRec.get(el);
    if (rec) {
      var same = true;
      for (var k = 0; k < rec.nodes.length; k++) if (rec.nodes[k].nodeValue !== rec.applied[k]) { same = false; break; }
      if (same) return true;
      // React 改写了其中某个节点：先把仍保留译文的兄弟节点还原为英文原文，再重新计算
      for (var r = 0; r < rec.nodes.length; r++) {
        try { if (rec.nodes[r].nodeValue === rec.applied[r]) rec.nodes[r].nodeValue = rec.orig[r]; } catch (e) {}
        nodeRec.delete(rec.nodes[r]);
      }
      parentRec.delete(el);
    }
    var parts = [];
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].nodeType !== 3) return false;
      parts.push(kids[i].nodeValue);
    }
    var merged = parts.join('');
    if (!hasLatin(merged)) return false;
    var out = tr(merged);
    if (out === merged) return false;
    // 只有整段翻译命中才写回；写入第一个节点，其余置空
    var origs = [];
    for (var a = 0; a < kids.length; a++) origs.push(kids[a].nodeValue);
    var applied = [];
    for (var b = 0; b < kids.length; b++) {
      var v = b === 0 ? out : '';
      kids[b].nodeValue = v;
      applied.push(v);
      nodeRec.set(kids[b], { orig: origs[b], applied: v });
    }
    parentRec.set(el, { nodes: Array.prototype.slice.call(kids, 0, kids.length), orig: origs, applied: applied });
    touchedParents.push(el);
    return true;
  }

  function processElement(el) {
    if (elSkipped(el)) return;
    // 整段合译（仅纯文本子节点）
    if (el.childElementCount === 0 && el.childNodes.length >= 2) {
      if (processParentMerged(el)) return;
    }
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) processTextNode(n);
      else if (n.nodeType === 1) processElement(n);
    }
    // 属性
    for (var i = 0; i < ATTRS.length; i++) {
      var at = ATTRS[i];
      if (attrSkipped(el, at)) continue;
      if (!el.hasAttribute || !el.hasAttribute(at)) continue;
      var v = el.getAttribute(at);
      if (!v || !hasLatin(v)) continue;
      var rec = attrRec.get(el);
      if (rec && rec[at] && rec[at].applied === v) continue;
      var out = tr(v);
      if (out === v) continue;
      el.setAttribute(at, out);
      if (!rec) { rec = {}; attrRec.set(el, rec); }
      rec[at] = { orig: v, applied: out };
      touchedAttrs.push(el);
    }
  }

  function processRoot(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      var p = root.parentElement;
      if (p && !elSkipped(p)) processTextNode(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) { if (elSkipped(root)) return; processElement(root); return; }
    // document / fragment
    var kids = root.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k.nodeType === 1) processElement(k);
      else if (k.nodeType === 3 && k.parentElement && !elSkipped(k.parentElement)) processTextNode(k);
    }
  }

  function processTitle() {
    if (LANG !== 'zh') return;
    var t = document.title;
    if (!t || !hasLatin(t)) return;
    if (titleRec && titleRec.applied === t) return;
    var out = tr(t);
    if (out === t) return;
    titleRec = { orig: t, applied: out };
    document.title = out;
  }

  function processMeta() {
    if (LANG !== 'zh') return;
    var list;
    try { list = document.querySelectorAll('meta[name],meta[property]'); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var at = 'content';
      if (attrSkipped(el, at) || !el.hasAttribute(at)) continue;
      var v = el.getAttribute(at);
      if (!v || !hasLatin(v)) continue;
      var rec = attrRec.get(el);
      if (rec && rec[at] && rec[at].applied === v) continue;
      var out = tr(v);
      if (out === v) continue;
      el.setAttribute(at, out);
      if (!rec) { rec = {}; attrRec.set(el, rec); }
      rec[at] = { orig: v, applied: out };
      touchedAttrs.push(el);
    }
  }

  // ---------- 全量扫描 ----------
  function scanAll() {
    if (LANG !== 'zh') return;
    if (applying) return;
    applying = true;
    try {
      processRoot(document.body || document.documentElement);
      processTitle();
      processMeta();
    } catch (e) { if (PAGE.console) console.warn('[VaelorathZH] scan error', e); }
    finally { applying = false; }
  }

  function restoreAll() {
    // 还原所有文本节点、合并节点、属性与标题
    for (var i = 0; i < touchedParents.length; i++) {
      var el = touchedParents[i];
      var rec = parentRec.get(el);
      if (!rec) continue;
      for (var k = 0; k < rec.nodes.length; k++) {
        try { if (rec.nodes[k].nodeValue === rec.applied[k]) rec.nodes[k].nodeValue = rec.orig[k]; } catch (e) {}
        nodeRec.delete(rec.nodes[k]);
      }
      parentRec.delete(el);
    }
    touchedParents.length = 0;
    for (var j = 0; j < touchedNodes.length; j++) {
      var n = touchedNodes[j];
      var r = nodeRec.get(n);
      if (!r) continue;
      try { if (n.nodeValue === r.applied) n.nodeValue = r.orig; } catch (e) {}
      nodeRec.delete(n);
    }
    touchedNodes.length = 0;
    for (var a = 0; a < touchedAttrs.length; a++) {
      var e2 = touchedAttrs[a];
      var ar = attrRec.get(e2);
      if (!ar) continue;
      for (var at in ar) {
        try { if (e2.getAttribute(at) === ar[at].applied) e2.setAttribute(at, ar[at].orig); } catch (e3) {}
      }
      attrRec.delete(e2);
    }
    touchedAttrs.length = 0;
    if (titleRec) {
      try { if (document.title === titleRec.applied) document.title = titleRec.orig; } catch (e) {}
      titleRec = null;
    }
  }

  // ---------- 观测与补扫 ----------
  var fastUntil = 0, fastTimer = null;
  var observer = null;

  function onMutations(muts) {
    if (LANG !== 'zh') return;
    if (applying) return;
    applying = true;
    try {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var an = m.addedNodes[j];
            if (an.nodeType === 1) { if (!elSkipped(an)) processElement(an); }
            else if (an.nodeType === 3 && an.parentElement && !elSkipped(an.parentElement)) {
              var p = an.parentElement;
              if (!(p.childElementCount === 0 && p.childNodes.length >= 2 && processParentMerged(p))) processTextNode(an);
            }
          }
        } else if (m.type === 'characterData') {
          var t = m.target;
          if (t && t.nodeType === 3 && t.parentElement && !elSkipped(t.parentElement)) {
            var pe = t.parentElement;
            if (pe.childElementCount === 0 && pe.childNodes.length >= 2 && processParentMerged(pe)) continue;
            var pRec = parentRec.get(pe);
            if (pRec) {
              var same = true;
              for (var k = 0; k < pRec.nodes.length; k++) if (pRec.nodes[k].nodeValue !== pRec.applied[k]) { same = false; break; }
              if (same) continue;
              parentRec.delete(pe);
            }
            processTextNode(t);
          }
        } else if (m.type === 'attributes') {
          // 属性变化（placeholder/title 等）按元素重扫属性
          var el = m.target;
          if (el && el.nodeType === 1 && !elSkipped(el)) {
            for (var q = 0; q < ATTRS.length; q++) {
              var at = ATTRS[q];
              if (attrSkipped(el, at)) continue;
              if (!el.hasAttribute(at)) continue;
              var v = el.getAttribute(at);
              var rec = attrRec.get(el);
              if (rec && rec[at] && rec[at].applied === v) continue;
              if (!v || !hasLatin(v)) continue;
              var out = tr(v);
              if (out === v) continue;
              el.setAttribute(at, out);
              if (!rec) { rec = {}; attrRec.set(el, rec); }
              rec[at] = { orig: v, applied: out };
              touchedAttrs.push(el);
            }
          }
        }
      }
    } catch (e) { if (PAGE.console) console.warn('[VaelorathZH] observer error', e); }
    finally { applying = false; }
    // 批量变更 → 开 1 秒快速补扫窗口
    fastUntil = Date.now() + 1000;
    if (!fastTimer) fastTimer = setInterval(function () {
      if (LANG === 'zh') scanAll();
      if (Date.now() > fastUntil) { clearInterval(fastTimer); fastTimer = null; }
    }, 60);
  }

  function onAnimEnd(e) {
    if (LANG !== 'zh') return;
    var t = e.target;
    if (t && t.nodeType === 1) { applying = true; try { processElement(t); } finally { applying = false; } }
  }

  function attach() {
    if (observer) return;
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    document.addEventListener('animationend', onAnimEnd, true);
    document.addEventListener('transitionend', onAnimEnd, true);
    PAGE.addEventListener('load', function () { scanAll(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) scanAll(); });
    setInterval(function () { if (LANG === 'zh' && !document.hidden) scanAll(); }, 1500);
  }

  // ---------- 语言切换 ----------
  function setLang(v) {
    v = v === 'en' ? 'en' : 'zh';
    var changed = v !== LANG;
    writeLang(v);
    if (v === 'en') { restoreAll(); }
    else if (changed) { scanAll(); }
    updateMenu();
  }
  function toggleLang() { setLang(LANG === 'zh' ? 'en' : 'zh'); if (PAGE.console) console.log('[VaelorathZH] lang =', LANG); }

  var menuIds = [];
  function updateMenu() {
    if (typeof GM_registerMenuCommand !== 'function') return;
    try {
      if (typeof GM_unregisterMenuCommand === 'function') {
        for (var i = 0; i < menuIds.length; i++) { try { GM_unregisterMenuCommand(menuIds[i]); } catch (e) {} }
      }
      menuIds = [];
      var label = LANG === 'zh' ? '语言：中文（点击切换到 English）' : 'Language: English（点击切换到中文）';
      menuIds.push(GM_registerMenuCommand(label, toggleLang));
      menuIds.push(GM_registerMenuCommand('重新翻译当前界面 (Alt+R)', function () { scanAll(); }));
      if (typeof GM_registerMenuCommand === 'function') menuIds.push(GM_registerMenuCommand('查看汉化状态', function () {
        alert('Vaelorath 汉化 ' + VERSION + '\n当前语言：' + (LANG === 'zh' ? '中文' : 'English') + '\n词典条数：' + RAW_COUNT + '（模板 ' + TPL.length + '）');
      }));
    } catch (e) {}
  }

  PAGE.addEventListener('keydown', function (e) {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var k = (e.key || '').toLowerCase();
    if (k === 'l') { e.preventDefault(); toggleLang(); }
    else if (k === 'r') { e.preventDefault(); scanAll(); }
  }, true);

  // ---------- Canvas 文本覆盖 ----------
  // 少数场景（如凛冬围攻投石车的浮动结算文字）由 canvas fillText 直接绘制，DOM 里没有文本节点；
  // 这里只替换绘制入参的文字，不改任何游戏逻辑。切回英文时原样透传。
  function patchCanvasText() {
    try {
      var Ctx = PAGE.CanvasRenderingContext2D;
      if (!Ctx || Ctx.prototype.__vzhCanvasText) return;
      Ctx.prototype.__vzhCanvasText = true;
      ['fillText', 'strokeText'].forEach(function (fn) {
        var orig = Ctx.prototype[fn];
        if (typeof orig !== 'function') return;
        Ctx.prototype[fn] = function (text, x, y, mw) {
          if (LANG === 'zh' && typeof text === 'string' && hasLatin(text)) {
            try { text = tr(text); } catch (e) {}
          }
          return mw === undefined ? orig.call(this, text, x, y) : orig.call(this, text, x, y, mw);
        };
      });
    } catch (e) {}
  }

  // ---------- 启动 ----------
  function boot() {
    patchCanvasText();
    if (LANG === 'zh') scanAll();
    attach();
    updateMenu();
  }
  patchCanvasText();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
    // DOM 早期就附着 observer，避免首屏闪英文
    var early = setInterval(function () {
      if (document.documentElement) { attach(); clearInterval(early); }
    }, 5);
  } else boot();

  // ---------- 对外 API ----------
  var api = {
    __engine: true,
    version: VERSION,
    get lang() { return LANG; },
    setLang: setLang,
    toggleLang: toggleLang,
    translate: tr,
    scan: scanAll,
    dictSize: RAW_COUNT,
    templateCount: TPL.length,
    bootAt: document.readyState
  };
  PAGE.__vaelorathZH = api;
  try { Object.defineProperty(PAGE, '__vaelorathZH', { value: api, configurable: true }); } catch (e) {}
})();
