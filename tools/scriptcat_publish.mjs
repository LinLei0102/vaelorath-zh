#!/usr/bin/env node
// 脚本猫（ScriptCat）发布/更新脚本 —— 走 curl 子进程，规避 Node undici 在某些网络环境下的超时。
// 用法：
//   node tools/scriptcat_publish.mjs my                           # 列出本账号已发布脚本
//   node tools/scriptcat_publish.mjs info <id>                    # 只读查看某个脚本
//   node tools/scriptcat_publish.mjs create                       # 首次创建
//   node tools/scriptcat_publish.mjs update <id> [changelog]      # 更新（版本号读自成品 @version）
// Key 读取顺序：环境变量 SCRIPT_CAT_KEY > 本机 game-localization Skill 发布文档固定值；
// Key 只在进程内使用，绝不写入 .user.js 或入库文件。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://scriptcat.org/api/v2';
const SCRIPT_FILE = path.join(root, 'vaelorath-zh.user.js');
const CONTENT_FILE = path.join(root, 'build', 'scriptcat_content.md');
const NAME = 'Vaelorath 汉化 · 瓦洛拉斯';

function readKey() {
  if (process.env.SCRIPT_CAT_KEY) return process.env.SCRIPT_CAT_KEY;
  const doc = 'C:/Users/Administrator/.workbuddy/skills/game-localization/references/scriptcat-publish.md';
  try {
    const raw = fs.readFileSync(doc, 'utf8');
    const m = /sc_pat_[A-Za-z0-9_-]+/.exec(raw);
    if (m) return m[0];
  } catch {}
  throw new Error('找不到 SCRIPT_CAT_KEY（环境变量未设且 Skill 文档不可读）');
}

const KEY = readKey();
const redact = s => String(s).replace(/sc_pat_[A-Za-z0-9_-]+/g, '[redacted]');

function curl(args) {
  const out = execFileSync('curl', ['-4', '-sS', '--max-time', '120', ...args], { encoding: 'utf8' });
  return out;
}

function api(method, urlPath, form) {
  const args = ['-X', method, '-H', 'Authorization: Bearer ' + KEY, '-H', 'accept: application/json'];
  if (form) for (const [k, spec] of Object.entries(form)) {
    args.push('-F', spec.file ? `${k}=<${spec.file}` : `${k}=${spec.value}`);
  }
  args.push(API + urlPath);
  const text = curl(args);
  try { return JSON.parse(text); } catch { return { raw: text }; }
}

const action = process.argv[2] || 'my';

if (action === 'my') {
  const j = api('GET', '/scripts?page=1&size=100&user_id=177553');
  const list = (j.data && j.data.list) || [];
  console.log('total', j.data && j.data.total);
  for (const s of list) console.log(s.id, (s.script && s.script.version) || '', s.name);
  process.exit(0);
}

if (action === 'info') {
  const id = process.argv[3];
  const j = api('GET', '/scripts/' + id);
  const d = j.data || {};
  console.log(JSON.stringify({ id: d.id, name: d.name, version: d.script && d.script.version, status: d.status }, null, 1));
  process.exit(0);
}

const code = fs.readFileSync(SCRIPT_FILE, 'utf8');
const version = (/^\/\/ @version\s+(\d+\.\d+\.\d+)/m.exec(code) || [])[1];
if (!version) { console.error('成品脚本找不到 @version'); process.exit(1); }
const content = fs.readFileSync(CONTENT_FILE, 'utf8');

if (action === 'create') {
  const j = api('POST', '/scripts', {
    name: { value: NAME },
    type: { value: '1' },
    public: { value: '1' },
    unwell: { value: '2' },
    content: { file: CONTENT_FILE },
    code: { file: SCRIPT_FILE },
  });
  console.log('create ->', redact(JSON.stringify(j)).slice(0, 600));
} else if (action === 'update') {
  const id = process.argv[3];
  if (!id) { console.error('用法：update <id> [changelog]'); process.exit(1); }
  const changelog = process.argv[4] || process.env.SCRIPT_CAT_CHANGELOG || ('更新至 v' + version);
  const j = api('PUT', '/scripts/' + id + '/code', {
    code: { file: SCRIPT_FILE },
    version: { value: version },
    content: { file: CONTENT_FILE },
    changelog: { value: changelog },
  });
  console.log('update v' + version + ' ->', redact(JSON.stringify(j)).slice(0, 600));
} else {
  console.error('未知动作：' + action);
  process.exit(1);
}
