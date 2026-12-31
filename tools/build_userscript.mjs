// Build userscript: merge dict/out/*.json → dict/zh.json → inline into engine → vaelorath-zh.user.js
import fs from 'node:fs';

const VERSION = (process.argv[2] || fs.readFileSync('VERSION', 'utf8')).trim();
const header = fs.readFileSync('src/header.txt', 'utf8').replaceAll('__VERSION__', VERSION);
let engine = fs.readFileSync('src/engine.js', 'utf8');

// merge chunks
const outFiles = fs.readdirSync('dict/out').filter(f => /^chunk_\d+\.json$/.test(f)).sort();
const zh = {};
let dup = 0, conflicts = 0;
for (const f of outFiles) {
  const obj = JSON.parse(fs.readFileSync('dict/out/' + f, 'utf8'));
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v !== 'string' || !v.trim()) continue;
    if (k in zh) { if (zh[k] !== v) { conflicts++; console.warn('CONFLICT', JSON.stringify(k).slice(0, 60), '=>', zh[k], '|', v); } dup++; continue; }
    zh[k] = v;
  }
}
// stable order = chunk order preserved (insertion order); write merged
fs.writeFileSync('dict/zh.json', JSON.stringify(zh, null, 0));
const entries = Object.keys(zh).length;

// inline（每个词条单独一行，避免超长单行被审核误判为混淆/压缩代码）
const dictJson = '{\n' + Object.keys(zh).map(k => '  ' + JSON.stringify(k) + ': ' + JSON.stringify(zh[k])).join(',\n') + '\n}';
if (!engine.includes('/*__VZH_DICT__*/{}')) throw new Error('dict placeholder not found in engine');
engine = engine.replace('/*__VZH_DICT__*/{}', () => dictJson);
engine = engine.replace('__VZH_VERSION__', VERSION);

const banner = `// Vaelorath 汉化 v${VERSION} · 词典 ${entries} 条 · 单文件自包含 · 生成于 ${new Date().toISOString().slice(0, 10)}\n`;
fs.writeFileSync('vaelorath-zh.user.js', header + banner + engine + '\n', 'utf8');
const size = fs.statSync('vaelorath-zh.user.js').size;
fs.writeFileSync('build/build_meta.json', JSON.stringify({ version: VERSION, entries, chunks: outFiles.length, dup, conflicts, size, builtAt: new Date().toISOString() }, null, 1));
console.log(`built vaelorath-zh.user.js v${VERSION}: chunks=${outFiles.length} entries=${entries} conflicts=${conflicts} size=${(size / 1024).toFixed(1)}KB`);
