#!/usr/bin/env node
// Checks the sources behind the "Sources" line of the castle pages (lib/sources.js): every row of
// reports/history-fase2-fuentes.csv and the names in data/source-publishers.json. Runs in prebuild.
//
// Fails (exit 1) when:
//   - a slug in the CSV has no castle file in data/castles;
//   - a URL is malformed (not an absolute http(s) URL);
//   - a URL is on Wikipedia or one of its mirrors (Wikipedia is never cited);
//   - a URL that is shown has no publisher name (add its domain to `domains`, or the URL to `urls` when the
//     domain hosts someone else's document).
// Warns (no failure) about the URLs left out on purpose: coordinates/postcode services, booking sites, held
// domains and links that no longer lead to the cited page (the `excluded` lists of source-publishers.json).
//
//   node scripts/check-sources.mjs

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { loadSourceRows, getCastleSources } = require('../lib/sources.js');

const ROOT = process.cwd();
const castlesDir = path.join(ROOT, 'data/castles');
const slugs = new Set();
for (const country of fs.readdirSync(castlesDir)) {
  const dir = path.join(castlesDir, country);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) slugs.add(f.slice(0, -5));
}

const rows = loadSourceRows();
const errors = [];
const excluded = {};

for (const row of rows) {
  const at = `reports/history-fase2-fuentes.csv:${row.line}`;
  if (!slugs.has(row.slug)) errors.push(`${at} unknown slug "${row.slug}"`);
  if (!row.host) { errors.push(`${at} malformed URL "${row.url}"`); continue; }
  if (row.reason === 'wikipedia') { errors.push(`${at} Wikipedia is never cited: ${row.url}`); continue; }
  if (row.reason) { (excluded[row.reason] ||= []).push(row); continue; }
  if (!row.name) errors.push(`${at} no publisher name for ${row.host} (add it to data/source-publishers.json): ${row.url}`);
}

const LABELS = {
  technical: 'coordinates/postcode services',
  booking: 'booking sites',
  held: 'held domains',
  unavailable: 'links that no longer lead to the cited page',
};
for (const [reason, list] of Object.entries(excluded)) {
  const hosts = [...new Set(list.map((r) => r.host))].sort().join(', ');
  console.warn(`check-sources — note: ${list.length} URL(s) not shown (${LABELS[reason] || reason}): ${hosts}`);
}

if (errors.length) {
  console.error(`check-sources — ${errors.length} error(s):`);
  for (const e of errors) console.error(`  ${e}`);
  process.exit(1);
}

const pages = [...slugs].filter((s) => getCastleSources(s).length > 0).length;
const shown = rows.length - Object.values(excluded).reduce((n, l) => n + l.length, 0);
console.log(`check-sources — OK (${rows.length} rows, ${shown} shown; ${pages} castle pages with a Sources line)`);
