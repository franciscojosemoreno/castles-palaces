// Fails the build when data/sacred-sites-nearby.json is wrong. Run automatically in `prebuild`:
//
//   node scripts/check-sacred-sites.mjs
//
// The file feeds the "Sacred sites nearby" section of the castle pages (links to sacred-landmarks.com).
// Rules:
//   1. Every key `<country>/<id>` is a published castle.
//   2. Each castle has 1 to 3 entries, none repeated.
//   3. `path` matches ^[a-z-]+/[a-z0-9-]+$, `name` is not empty and `km` is a number from 0 to 25.
// It does not use the network: `npm run check:official-urls` checks that the target pages still answer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data/sacred-sites-nearby.json'), 'utf-8'));
const errors = [];
let links = 0;

for (const [key, sites] of Object.entries(data)) {
  const file = path.join(root, 'data/castles', `${key}.json`);
  if (!/^[a-z-]+\/[a-z0-9-]+$/.test(key) || !fs.existsSync(file)) errors.push(`${key}: no such castle`);
  else if (JSON.parse(fs.readFileSync(file, 'utf-8')).status !== 'published') errors.push(`${key}: castle is not published`);

  if (!Array.isArray(sites) || sites.length < 1 || sites.length > 3) {
    errors.push(`${key}: must have 1 to 3 entries`);
    continue;
  }
  if (new Set(sites.map((s) => s.path)).size !== sites.length) errors.push(`${key}: repeated entry`);
  for (const s of sites) {
    links += 1;
    if (typeof s.path !== 'string' || !/^[a-z-]+\/[a-z0-9-]+$/.test(s.path)) errors.push(`${key}: bad path "${s.path}"`);
    if (typeof s.name !== 'string' || !s.name.trim()) errors.push(`${key}: empty name (${s.path})`);
    if (typeof s.km !== 'number' || !(s.km >= 0 && s.km <= 25)) errors.push(`${key}: km must be 0–25 (${s.path}: ${s.km})`);
  }
}

if (errors.length) {
  console.error(`check-sacred-sites — ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}
console.log(`check-sacred-sites — OK (${Object.keys(data).length} castles, ${links} links)`);
