# Vaelorath 汉化 · 瓦洛拉斯

为暗黑奇幻网页 RPG [Vaelorath](https://vaelorath.com/) 制作的**简体中文用户脚本**（Tampermonkey / 篡改猴、ScriptCat / 脚本猫通用）。纯展示层覆盖，不修改游戏本体、不发送任何数据、不碰账号与进度。

在线安装（脚本猫商店）：

```text
https://scriptcat.org/scripts/code/9955/vaelorath-zh.user.js
```

备用安装地址（GitHub raw 直链）：

```text
https://raw.githubusercontent.com/LinLei0102/vaelorath-zh/main/vaelorath-zh.user.js
```

也可以复制仓库根目录的 `vaelorath-zh.user.js` 全文，在脚本管理器里新建脚本粘贴保存。

## 功能

- **界面全量简体中文**：落地页、登录页、隐私/条款/退款/数据删除等法律页、SEO 对比页，以及游戏内主界面、战兽（繁育/淬炼/拍卖/配种市场/飞升）、地下城、竞技场、氏族、世界地图与巨龙风暴、战令、邮件、活动等面板的静态文案。
- **游戏自带 i18n 全覆盖**：bundle 内 `wc={bg:{...},en:{...}}` 全部 1830 条英文文案 + `*Bg/*En` 双语字段 + 三元语言分支 + 纯英文字面量 + 静态 SEO 页，合并去重后共 **3338 条**词条（3166 条精确匹配 + 172 条占位符模板），覆盖 3510 个测试场景。
- **动态文本**：支持 `{name}` / `${...}` 占位符模板（占位符捕获到的首领名/变异名会自动再译）、数字与单位规则（`{n}d` → `{n} 天`、`hit for 23` → 造成 23 点伤害）、` · ` 复合短语切分、React 多文本节点整段合译。
- **组合式文本**：装备名 `[稀有度] + 词缀 + 基础名`（如 `Rare Blackened Sapphire Silver Ring` → 稀有·熏黑蓝宝石银戒）、冒险任务标题 `动词 + 怪物 + 地点`、多句拼接的装备描述、被图标 token 切分的帮助段落（`[GEM]`/`[SHARD]`/emoji）均可翻译。
- **React 安全**：只改文本节点 `nodeValue` / 标题，不重建节点，不破坏合成事件；`MutationObserver` 同步补翻新渲染内容。
- **中英一键切换**：默认中文；切到 English 时用记录的原文**逐字还原**为原版文案，方便对照。
- **用户数据保护**：玩家自建的英雄名、氏族名、战兽昵称不进入词典，原样保留。

## 使用

1. 安装 [Tampermonkey](https://www.tampermonkey.net/) 或 [ScriptCat](https://scriptcat.org/) 浏览器扩展。
2. 打开上面的安装地址安装 `Vaelorath 汉化 · 瓦洛拉斯`。
3. 访问 <https://vaelorath.com/>，默认即显示中文。
4. **游戏内语言请保持 English**（游戏自带 BG/EN 开关选 EN）。覆盖层是把英文映射为中文；若游戏自身切到保加利亚语，内容无法映射。

### 切换语言 / 重译

- 浏览器工具栏 → 脚本管理器图标 → 菜单项「**语言：中文（点击切换到 English）**」，点击切换；
- 或快捷键 **Alt + L** 切换中英，**Alt + R** 重新扫描当前界面；
- 切换后刷新页面也会保持上次选择（`GM_setValue` + `localStorage['vaelorath_zh_lang']`）。

说明：这是第三方托管网页游戏，游戏本身没有可控的设置面板，因此切换入口按规范走脚本管理器菜单 + 快捷键，**不在页面角落里注入浮动按钮**。

### 控制台自检

在游戏页按 F12 打开控制台：

```js
__vaelorathZH                 // 版本、语言、词典条数、模板数
__vaelorathZH.scan()          // 立即重扫当前界面
__vaelorathZH.setLang('en')   // 切回英文
__vaelorathZH.setLang('zh')   // 切到中文
```

## 范围与已知限制

- **仅浏览器端界面本地化**。游戏名称、美术、音乐、原文版权归 Vaelorath 所有；本仓库只分发汉化脚本、词典与文档，**不包含**游戏本体源码、美术、音频或服务端数据（`site/` 仅是抓取当日的公开静态镜像，用于基线记录与离线校验）。
- **登录态游戏内界面未做真机遍历**：抓取时服务端对自动化访客返回 `403 Automated crawlers cannot start guest sessions.`，因此无法自动进入登录后的游戏界面。已通过静态语料全量校验 + 合成 DOM 全量测试 + 9 个公开路由真浏览器爬屏验证；游戏内面板如有个别漏翻或错位，欢迎反馈。
- **进度存在服务端**：本游戏没有本地存档文件，无法制作"残局存档"；也没有存档导入/导出入口需要汉化。
- 玩家自建名称、聊天/邮件里的玩家输入内容、动态生成的服务器公告原文、图片内文字不译。
- 游戏用 `Tn` 组件把 `[GEM]`/`[SHARD]` 图标 token 渲染成图标；整句翻译为「血钻/奥术碎片」文字，因此少数由脚本生成、未经这一串消耗的提示里图标会显示为文字。
- 游戏保持在 English 时覆盖层才能工作；游戏若改版新增文案，需要按下方"跟版"步骤补词条。

## 仓库结构

```text
vaelorath-zh.user.js      成品单文件脚本（内联 3355 条词典 + 引擎）
VERSION                   版本号（与 @version、引擎 VERSION 同步）
glossary.md               唯一权威术语表
TRANSLATION_RULES.md      翻译与校验规范
README.md                 本文件
site/                     抓取当日的公开静态镜像（基线，53 个文件 / 3.6 MB）
MIRROR.md5                site/ 全量 MD5 清单（跟版比对用）
src/header.txt            油猴元数据模板
src/engine.js             覆盖层引擎（精确词典 + 模板 + 规则 + 切分 + 菜单/快捷键）
src/i18n_en.json          从 bundle wc={...} 抽出的 1830 条英文 i18n
src/i18n_bg.json          对应的保加利亚语侧（键一致性校验用）
dict/in/chunk_01..40.json 分片输入（约 3364 条候选串 + 来源 tag）
dict/out/chunk_01..40.json 分片译文（{英文: 中文}）
dict/zh.json              合并后的词典（3355 条）
tools/mirror.mjs          Playwright 抓入口页与响应
tools/fetch_chunks.mjs    BFS 抓全量 chunk 与静态资源
tools/extract_*.mjs/.py   i18n / 双语字段 / 三元 / 字面量 / 法律页 / SEO 页提取
tools/make_chunks.mjs     去重切片
tools/validate_chunks.mjs 译文校验（占位符/西里尔/残留拉丁/缺键/白名单）
tools/build_userscript.mjs 合并词典并内联进引擎，产出成品脚本
tools/verify_public.mjs   真浏览器注入脚本，扫描 9 个公开路由残英并截图
tests/dom_test.mjs        合成 DOM 全量测试（精确/模板/拆分/往返）
tests/test_dom_feedback.mjs 真实 DOM 反馈回归（占位符递归/图标片段/组合名/规则/meta）
report/                   验收报告（acceptance.md）+ 公开页验证截图与 report.json
build/                    提取与测试元数据（build_meta.json、dom_test_report.json 等）
```

## 构建与验证

需要 Node.js ≥ 18（项目使用全局 `fetch`、ESM；仅验证脚本需本地 `playwright`）：

```bash
npm install playwright@1.66.1          # 仅运行真浏览器验证时需要
node tools/validate_chunks.mjs         # 期望：badChunks=0 missing=0
node tools/build_userscript.mjs        # 产出 vaelorath-zh.user.js
node tests/dom_test.mjs                # 期望：DOM TEST PASS
node tools/verify_public.mjs           # 需网络；期望 9 条路由 residual 0
```

重建镜像（跟版用）：

```bash
node tools/mirror.mjs                  # 重新抓取站点与 chunk
node tools/extract_i18n...             # 重新抽 i18n / 双语字段 / 字面量 / SEO 页
node tools/make_chunks.mjs             # 重新切片（新增串进入新的 chunk）
```

## 自动发布与版本管理

- 发布渠道：**ScriptCat 脚本猫**（脚本 ID 见 `publish/` 与验收报告），备用渠道为 GitHub 仓库。
- 版本号三处必须一致：`VERSION` 文件、`src/header.txt` 的 `@version`（构建时注入）、`src/engine.js` 的 `VERSION`（构建时注入）。
- `git config core.hooksPath .githooks` 启用仓库 hooks：`pre-commit` 做 `node --check` 并在脚本改动但版本未递增时自动递增 patch；`pre-push` 仅在推送 `main` 且发布脚本有变化时调用 `tools/scriptcat-sync.mjs`。
- GitHub Actions `.github/workflows/release-sync.yml`：push 到 `main` 时校验语法并用仓库 Secret `SCRIPT_CAT_KEY` 同步脚本猫；脚本未变化则跳过。
- 本地凭据读取顺序：环境变量 `SCRIPT_CAT_KEY`/`SCRIPT_CAT_ID` → 本机 game-localization Skill 发布文档内的固定值。**任何密钥都不写入本仓库或脚本**。

## 许可与致谢

- 汉化脚本代码与译文采用 MIT License；游戏原文、美术、音乐及一切专有内容不包含在许可范围内，其版权归 Vaelorath 及其作者所有。
- 游戏内音乐署名：Kevin MacLeod (incompetech.com)，`Lord of the Land`、`Drums of the Deep`、`The Pyre`、`Teller of the Tales`、`Suonatore di Liuto`，CC BY 4.0。
- 字体为游戏站点自带资源，遵循其各自许可（见 `site/` 内原始声明）。
