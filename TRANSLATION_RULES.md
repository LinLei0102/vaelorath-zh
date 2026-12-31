# 翻译规则（TRANSLATION_RULES）

本文件是 `dict/out/chunk_*.json` 译文的生产规范。术语以 `glossary.md` 为准，本文件只讲"怎么翻"和"怎么校验"。

## 1. 流程

```text
site/ 镜像 → 提取脚本 → build/*.json（语料）
  → tools/make_chunks.mjs   → dict/in/chunk_NN.json（分片输入，≤110 条/≤4200 字符）
  → 翻译（人工或分批）       → dict/out/chunk_NN.json（{英文原文: 中文译文}）
  → tools/validate_chunks.mjs（缺键/空值/占位符/西里尔字母/SAME AS EN/残留拉丁）
  → node tools/build_userscript.mjs（合并 dict/zh.json + 内联进引擎 → vaelorath-zh.user.js）
  → node tests/dom_test.mjs（合成 DOM 全量往返）
  → node tools/verify_public.mjs（真浏览器公共页残英扫描）
```

分片编号只增不改；每个 `chunk_NN.json` 的 key 必须与 `dict/in/chunk_NN.json` 里的 `s` 一字不差（含标点、emoji、首尾空白、零宽字符）。

## 2. 硬性约束

1. **占位符逐字保留**：`{name}`、`{n}`、`${...}` 的个数与拼写必须与原文完全一致（多重集相等），可移动位置、可重复但不可增删。
2. **不译清单**（`glossary.md` §2）：品牌/平台/支付名、技术单位与缩写（GP/HP/XP/VIP/AP/PvP/Lv./PvE/DPS/UI/UX/MMORPG/RPG 等）、emoji、版本号、邮箱、路由路径、玩家自建名称。
3. **图标 token**：代码里的 `[GOLD]`/`[GEM]`/`[SHARD]` 是图标占位，出现在整句文本里时写作「金币/血钻/奥术碎片」；单独作为数值标签时形如 `45 [GEM]` → `45 血钻`。
4. **禁止残留拉丁**：除白名单外，译文不得含连续拉丁字母词；西里尔字母（保加利亚语原文残留）一律 0 容忍。
5. **禁止 SAME AS EN**：除纯品牌/缩写/符号串外，译文不得与原文相同。
6. **不新增/删除句末标点**；` · ` 分隔的并列短语保持分隔符和顺序。
7. **全角标点**用于中文句读；数字、百分比、`+`、`×`、`/`、`:`（如 `03:00`）保持半角。
8. **按钮/短标签**：动宾短语或名词（`Claim` → `领取`，`Equip` → `装备`，`Forge` → `锻造`），不加句号。
9. **长段落**：暗黑奇幻基调、简洁有力；不逐词硬译，不加译者注，不增删信息。
10. **多文本节点**：React 会把 `<b>`、`<span>` 拆成兄弟文本节点，原文是整个段落的展示串，译文按整句给出（覆盖层会整段合译）。

## 3. 语料来源标签（`dict/in/*.json` 的 `tag` 字段）

| 前缀 | 来源 | 说明 |
|---|---|---|
| `i18n:<key>` | bundle 内 `wc={bg:{...},en:{...}}` | 游戏自带 1830 条同键字典的英文侧 |
| `pair:*` | `*Bg/*En` 字段、`{bg,en}` 对象 | 名称、描述、公告等双语字段的英文侧 |
| `bgen:*` | 三元表达式 `X==="bg"?A:B` | 按语言分支的英文串 |
| `tern:*` | 三元表达式（一侧含西里尔） | 同上 |
| `extra:*` | 纯英文字面量（LegalPages / AdminDashboard / index） | 不在 i18n 字典里的展示串 |
| `legal-fix` | 法律页漏翻补录 | chunk_39 |
| `seo` / `title` | 静态 SEO 页可见文本与 `<title>` | chunk_32–38 |

## 4. 校验器白名单原则

- `tools/validate_chunks.mjs` 的 `ALLOW` / `EXTRA_ALLOW` 只允许两类词：**上游品牌/平台名** 与 **国际通用技术缩写**（含单位）。
- 新增白名单必须能说清依据；不要为了"过校验"把普通英文词塞进白名单——宁可在译文里把它翻掉。
- 校验输出必须为 `badChunks=0 missing=0` 才能构建。

## 5. 覆盖层引擎的匹配优先级（翻译时的隐性影响）

`src/engine.js` 的 `tr(text)`：归一化（去零宽、NBSP→空格、弯引号拉直、空白折叠）→ 精确词典 → 占位符模板正则 → 数字/单位规则 → ` · ` / ` — ` / ` – ` / ` / ` 分隔切分 → 原文回退。

- 含 `{placeholder}` 的条目会被编译成模板正则；固定文本过短（`literal` 去掉占位符后字母不足 2 个且长度 < 5）的"弱模板"会被丢弃，避免误吞任意文本。
- 同一占位符出现多次时各自独立捕获（不要求两处相同），如 `Equalized Lineup ({size}v{size})` 能匹配 `10v11`。
- 玩家自建名称从不进入词典；切 English 时用 `WeakMap` 记录的原文逐字还原。
