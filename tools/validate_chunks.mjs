// Validate translated chunks: completeness, placeholder integrity, residual English.
import fs from 'node:fs';
const args = process.argv.slice(2);
const files = args.length ? args : fs.readdirSync('dict/in').filter(f => f.endsWith('.json'));
const EXTRA_ALLOW = ['Tanoth','Gladiatus','BiteFight','BattleKnight','Shakes','Fidget','Pogo','Kongregate','ArmorGames','Poki','Newgrounds','CrazyGames','Steam','iOS','Android','Windows','Mac','macOS','Linux','Chrome','Safari','Firefox','Edge','Telegram','Facebook','Instagram','TikTok','YouTube','Twitch','RPG','RPGs','MMO','MMORPG','F2P','P2W','PvE','DPS','AoE','RNG','UI','UX','API','CDN','SEO','2D','3D','FPS','NPC','NPCs','GEM','SHARD','MB','KB','GB','UTM','GBP','USD','EUR','BGN','CZK','SMS','QR','PIN','CSV','JSON','HTML','CSS','TXT','FAQ','Q&A','PBBG','PBBGs','Idle','Reddit','Discord','Kongregate','Google','Elethor','RuneScape','Melvor','Idle','TokenLordsRPG','Gameforge','Fallen','Sword','Idlescape','Hero','Zero','Torn','Donuts','Hellstone','Hellstones','Rubies','Ruby','Mushrooms','Mushroom','Bloodstones','Bloodstone','Points','Legacy','Knight','Shakes','Fidget'];
const ALLOW = new Set(['GP', 'HP', 'XP', 'VIP', 'AP', 'PvP', 'Lv', 'ID', 'UID', 'IP', 'AI', 'UTC', 'DEX', 'STR', 'CON', 'INT', 'LCK', 'DMG', 'DEF', 'OK', 'PWA', 'GDPR', 'EU', 'BG', 'EN', 'Vaelorath', 'Vaelorath’s', 'OAuth', 'Google', 'Tebex', 'Limited', 'PayPal', 'Discord', 'Reddit', 'itch.io', 'PBBG', 'CC', 'BY', 'Tebex', 'JPG', 'PNG', 'v2.0.0', 'Fortuna', 'Sofia', 'PvE', 'EU', 'VAT', 'GmbH', 'netcup', 'Art', 'Directive', 'Regulation', 'Act', 'Article', 'PBBG2026', 'BGFANS', 'RTP', 'FAQ', 'PDF', 'URL', 'CZK', 'USD', 'EUR', 'JPY', 'CNY']);

function phs(s) {
  const out = [];
  for (const m of s.matchAll(/\{[A-Za-z0-9_]+\}/g)) out.push(m[0]);
  for (const m of s.matchAll(/\$\{[^}]+\}/g)) out.push(m[0]);
  return out.sort();
}
for (const w of EXTRA_ALLOW) ALLOW.add(w);
let totalIn = 0, totalOut = 0, bad = 0, missingFiles = [];
for (const f of files) {
  const inPath = 'dict/in/' + f;
  const outPath = 'dict/out/' + f;
  const items = JSON.parse(fs.readFileSync(inPath, 'utf8')).items.map(x => x.s);
  totalIn += items.length;
  if (!fs.existsSync(outPath)) { missingFiles.push(f); console.log(`[${f}] MISSING out file (${items.length} items)`); continue; }
  let out;
  try { out = JSON.parse(fs.readFileSync(outPath, 'utf8')); } catch (e) { console.log(`[${f}] BAD JSON: ${e.message}`); bad++; continue; }
  const issues = [];
  for (const en of items) {
    const zh = out[en];
    if (zh == null) { issues.push(`MISSING: ${JSON.stringify(en).slice(0, 80)}`); continue; }
    if (typeof zh !== 'string' || !zh.trim()) { issues.push(`EMPTY: ${JSON.stringify(en).slice(0, 60)}`); continue; }
    const a = phs(en).join('|'), b = phs(zh).join('|');
    if (a !== b) issues.push(`PLACEHOLDER: ${JSON.stringify(en).slice(0, 70)} => ${JSON.stringify(zh).slice(0, 70)}`);
    if (/[А-Яа-я]/.test(zh)) issues.push(`CYRILLIC: ${JSON.stringify(zh).slice(0, 60)}`);
    const enToks = (en.match(/[A-Za-z][A-Za-z0-9'’-]*/g) || []).filter(w => w.length >= 2);
    const brandOnly = enToks.every(w => ALLOW.has(w.replace(/[’']s$/, '')) || ALLOW.has(w));
    if (zh === en && !brandOnly && !['Vaelorath', 'GP', 'VIP', 'PvP', 'AP', 'Lv.', 'HP', 'XP', 'OK', '…', '—', '·'].includes(en.trim())) issues.push(`SAME AS EN: ${JSON.stringify(en).slice(0, 60)}`);
    // residual latin words (ignore {placeholder} / ${...} tokens — they are required verbatim)
    const zhNoPh = zh.replace(/\$\{[^}]+\}/g, ' ').replace(/\{[A-Za-z0-9_]+\}/g, ' ')
      .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')   // e-mail addresses stay verbatim
      .replace(/(^|[\s（(])\/[A-Za-z0-9][A-Za-z0-9._\/-]*/g, '$1 '); // route paths like /data-deletion stay verbatim
    const words = (zhNoPh.match(/[A-Za-z][A-Za-z'’.-]*/g) || []).filter(w => w.length >= 2 && !ALLOW.has(w.replace(/[’']s$/, '')) && !ALLOW.has(w));
    if (words.length) issues.push(`LATIN(${words.join(',')}): ${JSON.stringify(en).slice(0, 50)} => ${JSON.stringify(zh).slice(0, 60)}`);
  }
  // extras not in input
  const extra = Object.keys(out).filter(k => !items.includes(k));
  if (extra.length) issues.push(`EXTRA KEYS: ${extra.length}`);
  totalOut += Object.keys(out).length;
  if (issues.length) { bad++; console.log(`[${f}] ${issues.length} issues`); for (const i of issues.slice(0, 40)) console.log('   ' + i); }
  else console.log(`[${f}] OK (${items.length})`);
}
console.log(`\nchunks in=${files.length} items=${totalIn} outKeys=${totalOut} badChunks=${bad} missing=${missingFiles.length}`);
process.exit(bad || missingFiles.length ? 1 : 0);
