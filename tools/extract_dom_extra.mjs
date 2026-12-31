// 提取真实 DOM 反馈中暴露的遗漏语料池：装备词缀池 zy、装备描述池 $y、任务动词池 kx、怪物地点 biomeEn、自定义任务标题 questTitleEn
import fs from 'node:fs';

const src = fs.readFileSync('site/assets/index-CGF6PwxS.js', 'utf8');
const dict = JSON.parse(fs.readFileSync('dict/zh.json', 'utf8'));
const unq = s => JSON.parse('"' + s + '"');

const biomes = new Set();
for (const m of src.matchAll(/biomeEn:"((?:[^"\\]|\\.)*)"/g)) biomes.add(unq(m[1]));
const qtitle = new Set();
for (const m of src.matchAll(/questTitleEn:"((?:[^"\\]|\\.)*)"/g)) qtitle.add(unq(m[1]));

const out = { prefixes: null, flavors: null, verbs: null, biomes: [...biomes].sort(), questTitles: [...qtitle].sort() };
// literals evaluated via Function (same technique as tools/extract_all_bilin.mjs)
const mz = /(?:^|[,;\s])zy=(\[[^\]]*\])/.exec(src);
out.prefixes = new Function('return ' + mz[1])();
function balancedArrayAt(startIdx) {
  // startIdx 指向 '['
  let depth = 0, q = null;
  for (let j = startIdx; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === '\\') { j++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '[') depth++;
    else if (c === ']') { depth--; if (!depth) return src.slice(startIdx, j + 1); }
  }
  return null;
}
const yi = src.indexOf('$y=[');
out.flavors = yi >= 0 ? new Function('return ' + balancedArrayAt(yi + 3))() : null;
const mk = /const kx=(\[[^\]]*\])/.exec(src);
out.verbs = mk ? new Function('return ' + mk[1])() : null;

console.log('prefixes', out.prefixes && out.prefixes.length, 'missing in dict:', (out.prefixes || []).filter(x => !(x in dict)).length);
console.log('flavors', out.flavors && out.flavors.length, 'missing in dict:', (out.flavors || []).filter(x => !(x in dict)).length);
console.log('verbs', out.verbs && out.verbs.length, 'missing in dict:', (out.verbs || []).filter(x => !(x in dict)).length);
console.log('biomes', out.biomes.length, 'missing in dict:', out.biomes.filter(x => !(x in dict)).length);
out.biomes.forEach(b => console.log('  biome', JSON.stringify(b), b in dict ? 'OK' : 'MISSING'));
console.log('questTitles', out.questTitles.length, 'missing in dict:', out.questTitles.filter(x => !(x in dict)).length);
out.questTitles.forEach(b => console.log('  qtitle', JSON.stringify(b), b in dict ? 'OK' : 'MISSING'));
fs.writeFileSync('build/dom_extra.json', JSON.stringify(out, null, 1));
