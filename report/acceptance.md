# 汉化验收报告 · Vaelorath 瓦洛拉斯

## 基本信息

- **日期 / 版本**：2026-12-31 / v1.0.2
- **游戏原名 / 中文译名**：Vaelorath → **瓦洛拉斯**（英文名音译，暗黑奇幻史诗感；未查到官方中文名，全项目统一：README 标题、脚本名、`document.title` 译文、术语表均用此名）
- **上游地址 / 镜像抓取日期**：<https://vaelorath.com/>（2026-12-31 抓取，SPA + Vite 构建，主 bundle `assets/index-CGF6PwxS.js` 1.1 MB，20 个路由 chunk，8 个静态 SEO 页）
- **选定路线与理由**：**路线 O（运行时覆盖层）+ 油猴脚本**。这是托管在服务端的在线网游，无法拿到游戏源码做构建期补丁，也没有本地存档文件；油猴单文件自包含脚本是唯一可分发的形态。游戏自带 `wc={bg,en}` 字典只覆盖 1830 条 i18n 文案，大量动态串、双语字段、SEO/法律页不在字典内，故在运行时用我们的词典覆盖层做展示层翻译。
- **切换入口与例外理由**：第三方托管游戏没有可控的设置面板，按规范改用 **脚本管理器菜单（「语言：中文（点击切换到 English）」）+ 快捷键 Alt+L / Alt+R**，不在游戏 UI 内注入任何按钮。
- **产物路径**：
  - 仓库：`vaelorath-zh.user.js`（v1.0.2，约 318 KB，单文件自包含）
  - ScriptCat 脚本猫：脚本 ID **9955**，<https://scriptcat.org/scripts/code/9955/vaelorath-zh.user.js>
  - GitHub：<https://github.com/LinLei0102/vaelorath-zh>（raw 直链 <https://raw.githubusercontent.com/LinLei0102/vaelorath-zh/main/vaelorath-zh.user.js>）
- **残局存档**：**不适用**。游戏进度存在服务端，无本地存档文件，也无法导入/导出存档；替代证据见下文「验证结果」第 3 项。
- **原版备份 / 基线**：`site/`（53 个文件、3,577,509 字节）全量 MD5 见 `MIRROR.md5`。
- **许可**：MIT（仅脚本代码与译文），游戏原文/美术/音乐权利归 Vaelorath 所有。

## 覆盖数据

| 指标 | 数值 | 说明 |
|---|---|---|
| 静态候选串 / 已配词条 | 3365 → 3364 → **3355** | `dict/in` 40 个分片初始 3365 条候选（含真实 DOM 反馈新增 chunk_40 的 18 条）；v1.0.2 移除 1 条含 JS 三元的无效模板（改由运行时规则翻译）后 3364 条，合并去重后 3355 条（9 条同键重复，0 冲突） |
| 静态覆盖率 | **100%**（3364/3364 候选均有译文；合并去重后 3355 条入典） | 9 条跨分片同键重复，非漏翻 |
| 词典条数 | 3355 | 3184 条精确匹配 + 171 条占位符模板；另有 67 个 Tn 图标片段映射、38 个装备词缀、20 个任务动词、45 个任务地点由引擎组合使用 |
| 规则模板条数 | 171 | `compileTemplate` 编译为 `^...$` 正则；弱模板（固定文本过少）自动丢弃；另有 37 条运行时数字/格式规则（含投石车结算） |
| 游戏自带 i18n | 1830 条 | `wc={bg,en}`，bg/en 键完全一致，仅 4 条 bg==en |
| 首轮残留 → 末轮残留 | 4 条（3 个 SEO 路由）→ **0**（9 个公开路由全部） | 首轮残留为 `UX`/`UI`/`MMORPG` 三个通用缩写，补入白名单后末轮所有路由 `residual 0`，白名单见下 |

**语料来源分布**：i18n 1830 + `*Bg/*En` 双语字段（475 组 612 串）+ `{bg,en}` 对象 247 + 语言三元 178 + bundle 纯英文字面量（LegalPages 63 / AdminDashboard 136 / index 210）+ SEO 页 378 条可见文本 + 8 个 `<title>` + 法律页补录 17 条（chunk_39）。

## 残留白名单（逐条说明理由）

最终公开页扫描 `residual=0`；以下 token 允许留在中文界面内（`tools/validate_chunks.mjs` 的 `ALLOW`/`EXTRA_ALLOW` 与 `tools/verify_public.mjs` 的 `ALLOW`）：

| 串 | 位置 | 保留依据（术语表条目） |
|---|---|---|
| `Vaelorath` | 标题、正文 | 游戏名不译英文名；中文语境下多数位置用「瓦洛拉斯」，域名/邮箱/技术标识保持原文 |
| `GP` `HP` `XP` `VIP` `AP` `PvP` `PvE` `Lv.` | 全站数值/标签 | 术语表 §2 技术缩写，国际通用 |
| `DPS` `AoE` `RNG` `MMORPG` `RPG(s)` `PBBG(s)` `UI` `UX` `FPS` `NPC` | 攻略/对比/SEO 页 | 国际通用游戏术语缩写 |
| `Tebex` `PayPal` `Google` `Discord` `Reddit` `itch.io` `PWA` `GDPR` `EU` `VAT` | 法律页/页脚 | 品牌与合规专名 |
| `Elethor` `RuneScape` `Melvor Idle` `TokenLordsRPG` `Gameforge` `Fallen Sword` `Idlescape` `Hero Zero` `Torn` `Tanoth` `Gladiatus` `BiteFight` `BattleKnight` `Shakes & Fidget` `Rubies` `Mushrooms` `Hellstone` `Bloodstones` 等 | 对比页/攻略页 | 第三方竞品品牌名，不译（单独成节点时加《》仅作中文排版） |
| `Sofia` `UTC` `CZK` `USD` `EUR` `GmbH` `netcup` `OAuth` `localStorage` `deviceHash` `vaelorath.com` `data-deletion` | 法律/技术文本 | 地名/时区/货币/技术标识 |
| `Kevin MacLeod` `incompetech.com` `CC BY 4.0` 及五首曲名 | 页脚音乐署名 | 署名与曲名原样保留（CC BY 要求） |
| `BG` `EN` | 语言按钮 | 语言代码 |
| `OK` `FAQ` `URL` `PDF` `AI` `ID` `UID` `IP` `JPG` `PNG` | 通用缩写 | 术语表 §2 |
| emoji（💎⏳🔮⭐🔥🎨 等） | 全站 | 原样保留 |

## 验证结果

- [x] **游戏名已定中文译名**：瓦洛拉斯；`document.title` 译文为「瓦洛拉斯 — 暗黑奇幻浏览器 RPG 与战兽繁育」；术语表 / README / 脚本名 / 商店页统一。
- [ ] **残局存档**：不适用（服务端进度，无存档文件）。
- [x] **（网游替代证据）**：
  1. **镜像基线**：`site/` 53 文件 / 3.58 MB，`MIRROR.md5` 可逐文件核对；跟版时重抓并对比 MD5 定位改动 chunk。
  2. **静态全量语料校验**：`node tools/validate_chunks.mjs` → `chunks in=40 items=3364 outKeys=3364 badChunks=0 missing=0`（缺键 0 / 空值 0 / 占位符多重集不一致 0 / 西里尔字母 0 / SAME AS EN 0 / 残留拉丁 0）。
  3. **合成 DOM 全量测试**：`node tests/dom_test.mjs` → `exact 3184/3184, tpl 171/171, split 171/171, EN restore 3526/3526, ZH re-apply 3526/3526`, 动态更新 3 例通过，`pageerror 0`，`DOM TEST PASS`。
  3b. **真实 DOM 反馈回归（v1.0.2）**：用户在真实登录态浏览器抓取的 438 条残留清单已逐条分诊；并针对最新截图补测投石车结算文字。`node tests/test_dom_feedback.mjs` 27 个用例全通过（`${...}` 模板、占位符递归译名、Tn 图标片段、装备名/任务名组合、多句拼接、数字规则、投石车结算行/上一投结果、meta content、canvas fillText 覆盖、EN 还原），`DOM FEEDBACK TEST PASS`。剩余未译项均为玩家聊天、玩家自建名、`data-*` 属性值/技术 ID、保加利亚语原文与拆空后的纯数字/emoji 片段（由浏览器快照剥离 emoji 造成，真实 DOM 片段由 Tn 片段词典命中）。
  4. **真浏览器公共页爬屏**：`node tools/verify_public.mjs` 注入成品脚本访问 9 个公开路由（`/`、`/login`、`/privacy`、`/terms`、`/refund-policy`、`/data-deletion`、`/alternatives/`、`/best-medieval-browser-rpgs/`、`/alternatives/tanoth/`），**全部 `residual 0`**，中文渲染字符合计 10,698，`roundtrip true`（切英文逐字还原再切回中文），`errors 0`。截图见 `report/verify_public/*.png`，数据见 `report/verify_public/report.json`。
- [x] **（网游）用户数据保护**：玩家自建英雄名 / 氏族名 / 战兽昵称不在词典中，覆盖层无法匹配即原样保留；切英文通过 `WeakMap` 还原原文；`processElement` 只改 `nodeValue`、不重建节点，实测 `pageerror` / `console.error` 均为 0。
- [x] **发布管线就绪**：`@version` 1.0.2 与 `VERSION`、引擎 `VERSION` 三处一致（构建时由 `VERSION` 注入）；ScriptCat 已发布脚本 9955；GitHub 仓库 `LinLei0102/vaelorath-zh` 已推送（推送后经 Contents API 复核仓库内 `vaelorath-zh.user.js` 与本地字节一致）；GitHub Webhook 已配置（id 732239204，Payload `https://scriptcat.org/api/v2/webhook/177553`、`application/json`、secret、仅 push）；pre-commit/pre-push 与 Actions `release-sync` 已配置，实际同步走 `tools/scriptcat-sync.mjs` / `tools/scriptcat_publish.mjs`（API Key 方式，`my`/`info`/`create`/`update` 子命令）。`@icon` 指向 `https://vaelorath.com/assets/logo-192.png`（`curl -I` 200 `image/png`），发布后 `/api/v2/scripts/9955/icon` 已可取到 34 KB PNG；Key/Secret 写入 Skill 文档与本机环境，不在仓库内。注：构建机直连 `raw.githubusercontent.com` 超时，raw 直链未在本机 curl 验证，以 Contents API 与 GitHub 页面为准。
- [x] **存档系统检查**：不适用（无本地存档）。`save_export_probe` 类检查在网游场景不适用，已在 README 说明。
- [x] **三重扫描**：运行时巡检（`verify_public.mjs` 渲染后文本 + 属性） / DOM 残留扫描（同一脚本 `residual` 正则） / 静态碎片扫描（bundle 31,706 条字面量 + i18n + 双语字段 + 三元 + SEO 页 + 法律页），三项均执行。
- [x] **canvas / 原生弹窗 / 限时活动 / 更新日志**：限时活动文案（Winter Siege、圣诞活动、World Dragon 等）已从 bundle 静态提取翻译；v1.0.2 起对 canvas 2D 的 `fillText` / `strokeText` 文字做展示层替换（覆盖凛冬围攻投石车的浮动结算标签），其余 canvas 绘制内容与原生弹窗仍属游戏内登录态界面，**未做真机遍历（见已知限制）**。
- [x] **占位符多重集不一致数**：0。
- [x] **非显示位置 token 差异**：0（覆盖层只改文本节点 `nodeValue` 与 `document.title`，不触碰属性/样式/类名；`verify_public` 无控制台错误）。
- [x] **术语漂移**：0（术语表统一后，品牌名回改、`Best Medieval Browser RPGs` 等跨分片冲突统一）。
- [x] **译文一致性复查**：`dict/out` 40 个分片合并冲突数 `conflicts=0`；同键重复 9 条，合并时一致。
- [ ] **TMT 专项**：不适用（非 TMT/增量游戏）。
- [x] **A/B 回归**：词典 A/B（英文基线 vs 中文覆盖层，9 路由逐字还原通过）；引擎 A/B（合成 DOM 全量 3526 场景往返通过 + 真实 DOM 反馈 27 用例 + canvas fillText 中英透传）；风险矩阵（弱模板防误吞、重复占位符独立捕获、`${...}` 占位符替换、含 JS 表达式模板不直接入典三处已修复并有回归用例）。
- [x] **干净重放**：`validate_chunks` → `build_userscript` → `dom_test` → `test_dom_feedback` → `verify_public` 全链路重跑通过；构建输出 `build/build_meta.json` 记录 `entries=3355 chunks=40 conflicts=0`。
- [x] **中英切换入口**：脚本管理器菜单 + Alt+L（不注入按钮，例外理由已写明）；默认中文；中→英→中往返 `EN restore 3526/3526`、`ZH re-apply 3526/3526`、`roundtrip true`；英文模式无译文残留。
- [ ] **存档双向兼容**：不适用（无存档）。
- [x] **性能**：纯同步文本节点覆盖 + `MutationObserver` 同步补翻 + 1.5s 兜底补扫；`verify_public` 9 路由加载完成耗时正常、无控制台错误；`WeakMap` 原文缓存 + 归一化缓存，无显著退化（未测得 FPS 数据，网游登录态下无法采样）。

## 已知限制与跟版策略

- **无法覆盖的内容**：
  1. 登录后的游戏内界面未能自动化遍历：`POST /api/auth/guest` 获取访客 cookie 后，`/api/call/initializeOrSyncUser` 返回 **403 `Automated crawlers cannot start guest sessions.`**，无法进入游戏主体界面。已用静态全量语料（bundle 字面量、i18n、双语字段、三元、chunk 内容）+ 合成 DOM 测试 + 公开页真浏览器扫描替代。若有真实登录态，可按 `assets/online-crawl-template.py` 思路逐面板截图补验。
  2. 服务端动态内容（服务器公告、玩家名、聊天、邮件正文）无法静态提取，按规范保留原文。
  3. 游戏用 `Tn` 组件把 `[GEM]` / `[SHARD]` 图标 token 渲染成图标；覆盖层对整句文本整节点翻译为「血钻 / 奥术碎片」文字，少数动态拼接提示里图标会变成文字。
  4. 游戏自带 BG/EN 必须保持 English，覆盖层按英文原文映射；若游戏自身切保加利亚语则不能翻译。
- **上游更新时固定步骤**：
  1. `node tools/mirror.mjs` 重新抓取首页与响应；`node tools/fetch_chunks.mjs` 重新 BFS 抓 chunk；对比 `MIRROR.md5` 定位改动的 `assets/*-[HASH].js`。
  2. `node tools/extract_i18n...` / `extract_all_bilin.mjs` / `extract_tern2.mjs` / `build_corpus.mjs` / `build_extras.mjs` / `extract_seo_pages.mjs` 重新提取语料。
  3. `node tools/make_chunks.mjs` / `make_seo_chunks.mjs` 切新分片（新增串进入新 chunk，旧分片不改）。
  4. 翻译新分片到 `dict/out/`，`node tools/validate_chunks.mjs` 必须 0 issue。
  5. `node tools/build_userscript.mjs`（版本号自动读 `VERSION`，或先手动改 `VERSION` 递增 minor）→ `node tests/dom_test.mjs` → `node tools/verify_public.mjs`。
  6. 提交并推送 `main`：pre-commit 校验/自动递增版本，pre-push 或 GitHub Actions 调 `tools/scriptcat-sync.mjs` 同步 ScriptCat（仅成品脚本变化时触发）。
- **词典版本目录**：`dict/in/chunk_01..40.json` + `dict/out/chunk_01..40.json`，合并产物 `dict/zh.json`；渲染别名表见 `glossary.md`。

## 发布产物清单

| 文件 / 产物 | 校验和 / 标识 | 发布渠道 |
|---|---|---|
| `vaelorath-zh.user.js`（v1.0.2） | 约 318 KB（325,890 字节），`@version 1.0.2` | GitHub 仓库根目录 + ScriptCat |
| `MIRROR.md5` | 53 行 / 53 文件 | GitHub 仓库 |
| ScriptCat 脚本 | ID **9955**，status=3，`/icon` 200 image/png | <https://scriptcat.org/scripts/code/9955/vaelorath-zh.user.js> |
| raw 备用安装地址 | — | <https://raw.githubusercontent.com/LinLei0102/vaelorath-zh/main/vaelorath-zh.user.js> |
| 验证截图 / 数据 | `report/verify_public/*.png`（9 张）+ `report.json` | GitHub 仓库 |
| 验收报告 / 术语表 / 规则 | `report/acceptance.md`、`glossary.md`、`TRANSLATION_RULES.md` | GitHub 仓库 |

- [x] **发布核对**：`@version` 与 `VERSION` 一致（1.0.2）；Webhook 配 raw 直链 + `application/json` + push 事件（Secret 见 Skill 文档，未入库）；Key/Secret 未写入 `*.user.js` 或任何入库文件；`@icon` 图片直链 200 image/png，`/icon` 可取到图。**审核状态**：v1.0.0 首次提交（脚本 9955）卡在脚本猫 AI 审核（页面 404 / status=3）。按站内公开规则「禁止压缩/混淆代码」与脚本头规范整改后已提交 v1.0.1 / v1.0.2：补齐 `@license`/`@homepageURL`/`@supportURL`/`@updateURL`/`@downloadURL`/`@description:en`、`@namespace` 改为仓库 URL、`@author` 与账号一致，补充隐私/权限注释（含 canvas 文字替换说明），内嵌词典由单行 JSON 改为逐条换行；若仍为人工审核中，等待站内审核（社区反馈通常 1–2 天）即可。
- [x] **项目已整理为 GitHub 就绪**：README / .gitignore / LICENSE / CHANGELOG / 无临时文件与个人路径（脚本与文档均使用相对路径或公开 URL）。
- [x] **README 已完成**：原项目无 README，按规范新建中文 README，含安装、功能、使用、切换、限制、结构、构建验证、发布、许可致谢。

## 反馈与维护台账（发布后追加）

| 日期 | 反馈原文 | 根因 | 修复条目 | 同族扫描命中 | 回归 | 备注 |
|---|---|---|---|---|---|---|
| | | | | | | |

- [ ] （如有反馈）已以反馈条目为种子做同族排查，候选逐条判定并登记。
- [ ] （如有反馈）修复后已重跑占位符 / 一致性 / 三重扫描 / 切换往返 / A/B 回归。
