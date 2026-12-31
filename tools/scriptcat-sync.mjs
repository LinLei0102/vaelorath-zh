#!/usr/bin/env node
// 自包含脚本猫同步脚本：比对远程 @version，落后则 PUT 更新。
// 凭据读取：环境变量 SCRIPT_CAT_KEY > 本机 game-localization Skill 发布文档固定值；不写入仓库。
// 用 curl 子进程发请求（Node undici 在本机网络下会偶发连接超时）。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://scriptcat.org/api/v2';
const ID = process.env.SCRIPT_CAT_ID || '9955';
const SCRIPT_PATH = path.join(root, 'vaelorath-zh.user.js');
const CONTENT_PATH = path.join(root, 'build', 'scriptcat_content.md');

function readKey() {
  if (process.env.SCRIPT_CAT_KEY) return process.env.SCRIPT_CAT_KEY;
  const candidates = [
    path.join(process.env.HOME || process.env.USERPROFILE || '', '.workbuddy', 'skills', 'game-localization', 'references', 'scriptcat-publish.md'),
    'C:/Users/Administrator/.workbuddy/skills/game-localization/references/scriptcat-publish.md',
  ];
  for (const c of candidates) {
    try {
      const raw = fs.readFileSync(c, 'utf8');
      const m = /sc_pat_[A-Za-z0-9_-]+/.exec(raw);
      if (m) return m[0];
    } catch {}
  }
  return '';
}
const key = readKey();
if (!key) { console.error('[scriptcat-sync] 缺少 SCRIPT_CAT_KEY（环境变量与 Skill 文档都读不到）'); process.exit(1); }

const code = fs.readFileSync(SCRIPT_PATH, 'utf8');
const version = (/^\/\/ @version\s+(\d+\.\d+\.\d+)/m.exec(code) || [])[1];
if (!version) { console.error('[scriptcat-sync] 成品脚本找不到 @version'); process.exit(1); }
const redact = s => String(s).replace(/sc_pat_[A-Za-z0-9_-]+/g, '[redacted]');

function curl(args) {
  return execFileSync('curl', ['-4', '-sS', '--max-time', '120', ...args], { encoding: 'utf8' });
}

async function main() {
  const remoteText = curl(['-H', 'Authorization: Bearer ' + key, API + '/scripts/' + ID]);
  let remote = null;
  try { remote = JSON.parse(remoteText); } catch {}
  const remoteVersion = remote && remote.data && remote.data.script && remote.data.script.version;
  if (!remoteVersion) {
    console.error('[scriptcat-sync] 读取远程脚本失败: ' + redact(remoteText).slice(0, 200));
    process.exitCode = 1; return;
  }
  if (remoteVersion === version) { console.log('[scriptcat-sync] ScriptCat 已是 v' + version + '（id ' + ID + '），跳过'); return; }

  const changelog = process.env.SCRIPT_CAT_CHANGELOG || ('v' + version + '：自动同步');
  const text = curl([
    '-X', 'PUT', '-H', 'Authorization: Bearer ' + key,
    '-F', 'code=<' + SCRIPT_PATH,
    '-F', 'version=' + version,
    '-F', 'content=<' + CONTENT_PATH,
    '-F', 'changelog=' + changelog,
    API + '/scripts/' + ID + '/code',
  ]);
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (data && data.code === 0) {
    console.log('[scriptcat-sync] 已发布 v' + version + '（原 v' + remoteVersion + '）到 ScriptCat 脚本 ' + ID);
  } else {
    console.error('[scriptcat-sync] 发布失败: ' + redact(text).slice(0, 300));
    if (text.includes('1800')) console.error('[scriptcat-sync] 命中频次限制：稍后再试或改用 GitHub Webhook');
    process.exitCode = 1;
  }
}
main().catch(e => { console.error('[scriptcat-sync] ' + redact(e.message)); process.exit(1); });
