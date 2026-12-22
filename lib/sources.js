// The "Sources" line at the end of a castle page's History section, built at build time from
// reports/history-fase2-fuentes.csv (one row per sourced fact: slug,dato,url) and the publisher names in
// data/source-publishers.json. CommonJS so scripts/check-sources.mjs (prebuild) uses the same rules.
//
//   const { getCastleSources } = require('./sources');
//   getCastleSources('trasmoz-castle');
//   // [{ name: 'Turismo de Aragón', url: 'https://www.turismodearagon.com/ficha/trasmoz/', facts: 3 }, …]
//
// One entry per publisher, deduplicated. A publisher with several URLs links to the one that backs the most
// facts of that page. Entries are ordered by the number of facts they back (most first), then by name.
// URLs of excluded kinds (coordinates and postcode services, booking sites, held domains, links that no longer
// lead to the cited page) stay in the CSV but are not shown.

/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS on purpose: scripts/check-sources.mjs and
   scripts/generate-llms-txt.mjs load this file with createRequire. */
const fs = require('fs');
const path = require('path');

const ROOT = process.cwd();
const CSV_FILE = path.join(ROOT, 'reports/history-fase2-fuentes.csv');
const PUBLISHERS_FILE = path.join(ROOT, 'data/source-publishers.json');

/** Wikipedia and its mirrors: never cited. scripts/check-sources.mjs fails the build if one appears. */
const WIKIPEDIA_RE = /(^|\.)(wikipedia\.org|wikiwand\.com|wikizero\.com|wiki2\.org|dbpedia\.org|everybodywiki\.com|wikiredia\.com|wikimili\.com)$/;

/** Minimal RFC 4180 parser: quoted fields may hold commas, newlines and doubled quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f !== ''));
}

/** "https://www.Example.org/a/b/" → "example.org/a/b": the form used as a key in source-publishers.json. */
function urlKey(url) {
  return url.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '').toLowerCase();
}

/** Host without "www.", or null when the URL is not a well-formed http(s) URL. */
function hostOf(url) {
  try {
    const u = new URL(url.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.hostname.toLowerCase().replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

const inList = (host, list) => list.some((d) => host === d || host.endsWith(`.${d}`));

/**
 * Why a URL is not shown (one of the `excluded` lists of source-publishers.json, or 'wikipedia'), or null when
 * it is shown.
 */
function exclusionReason(url, host, publishers) {
  const ex = publishers.excluded || {};
  if (WIKIPEDIA_RE.test(host)) return 'wikipedia';
  if (inList(host, ex.technical || [])) return 'technical';
  if (inList(host, ex.booking || [])) return 'booking';
  if (inList(host, ex.held || [])) return 'held';
  if ((ex.unavailable_urls || []).includes(urlKey(url))) return 'unavailable';
  return null;
}

/** Display name of the publisher of a URL: an exact URL entry first, then the domain (or a parent domain). */
function publisherName(url, host, publishers) {
  const byUrl = publishers.urls?.[urlKey(url)];
  if (byUrl) return byUrl;
  const parts = host.split('.');
  for (let i = 0; i < parts.length - 1; i++) {
    const name = publishers.domains?.[parts.slice(i).join('.')];
    if (name) return name;
  }
  return null;
}

/** Every CSV row, read and classified. Used by the page and by scripts/check-sources.mjs. */
function loadSourceRows() {
  const publishers = JSON.parse(fs.readFileSync(PUBLISHERS_FILE, 'utf-8'));
  const [header, ...rows] = parseCsv(fs.readFileSync(CSV_FILE, 'utf-8'));
  const col = (name) => header.indexOf(name);
  const [iSlug, iUrl] = [col('slug'), col('url')];
  return rows.map((r, n) => {
    const slug = (r[iSlug] || '').trim();
    const url = (r[iUrl] || '').trim();
    const host = hostOf(url);
    const reason = host ? exclusionReason(url, host, publishers) : null;
    return {
      line: n + 2,
      slug,
      url,
      host,
      reason,
      name: host && !reason ? publisherName(url, host, publishers) : null,
    };
  });
}

/** @typedef {{ name: string, url: string, facts: number }} CastleSource */

/** @type {Map<string, CastleSource[]> | null} */
let bySlug = null;

/**
 * The publishers shown in a castle page's Sources line (empty when none survives the exclusions).
 * @param {string} slug castle id (the ficha's file name)
 * @returns {CastleSource[]}
 */
function getCastleSources(slug) {
  if (!bySlug) {
    bySlug = new Map();
    const grouped = new Map(); // slug → name → url → facts
    for (const row of loadSourceRows()) {
      if (!row.host || row.reason || !row.name) continue;
      if (!grouped.has(row.slug)) grouped.set(row.slug, new Map());
      const names = grouped.get(row.slug);
      if (!names.has(row.name)) names.set(row.name, new Map());
      const urls = names.get(row.name);
      urls.set(row.url, (urls.get(row.url) || 0) + 1);
    }
    for (const [s, names] of grouped) {
      const list = [...names].map(([name, urls]) => {
        // Map keeps insertion (CSV) order, so a tie goes to the URL listed first.
        const [url] = [...urls].reduce((best, cur) => (cur[1] > best[1] ? cur : best));
        const facts = [...urls.values()].reduce((a, b) => a + b, 0);
        return { name, url, facts };
      });
      list.sort((a, b) => b.facts - a.facts || a.name.localeCompare(b.name));
      bySlug.set(s, list);
    }
  }
  return bySlug.get(slug) || [];
}

module.exports = { parseCsv, urlKey, hostOf, loadSourceRows, getCastleSources, WIKIPEDIA_RE };
