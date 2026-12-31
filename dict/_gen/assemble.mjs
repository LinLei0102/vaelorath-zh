import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const ids = process.argv.slice(2);
let fail = 0;
for (const id of ids) {
  const mod = await import(pathToFileURL(`./dict/_gen/chunk_${id}.mjs`).href);
  const zh = mod.default;
  const items = JSON.parse(fs.readFileSync(`dict/in/chunk_${id}.json`, 'utf8')).items;
  if (zh.length !== items.length) {
    console.error(`chunk_${id}: count mismatch zh=${zh.length} in=${items.length}`);
    fail++;
    // still emit partial to help locate
    fail = fail;
    continue;
  }
  const out = {};
  items.forEach((it, i) => { out[it.s] = zh[i]; });
  fs.writeFileSync(`dict/out/chunk_${id}.json`, JSON.stringify(out, null, 1) + '\n', 'utf8');
  console.log(`chunk_${id}: wrote ${Object.keys(out).length} keys`);
}
process.exit(fail ? 1 : 0);
