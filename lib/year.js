// The year a guide is "for", used wherever a page title or meta says "… Guide <year>".
//
// Rule (decided 2026-12-18): from 1 December the guide already carries the next year, so a December 2026
// build publishes "Visitor Guide 2027" (travellers searching in December plan next year's trips). The
// month is read in UTC, the Vercel build clock, so a local build and the deploy agree.
//
// `{year}` in a meta_title / meta_description (castles) or meta.title / meta.description (tours) is
// replaced with it, and the castle page's default title ("… Visitor Guide <year>") uses it too. A real
// date inside a meta ("newly opened in 2026", "Valid March 28–November 8, 2026") stays written by hand.
// Not for: the footer © (current calendar year), dateModified / sitemap lastmod (real git dates).
// scripts/check-year-placeholder.mjs fails the build when a `{year}` is left in the data or in the built HTML.
//
// Plain CommonJS so the Next build (TypeScript, allowJs) and the Node scripts (scripts/lint-public-copy.mjs
// checks the filled-in metas) share the one rule.

/** @param {Date} [now] @returns {number} */
function guideYear(now = new Date()) {
  return now.getUTCFullYear() + (now.getUTCMonth() === 11 ? 1 : 0);
}

/**
 * @template {string | undefined | null} T
 * @param {T} text
 * @returns {T}
 */
function fillYear(text) {
  if (typeof text !== 'string') return text;
  return /** @type {T} */ (text.replace(/\{year\}/g, String(guideYear())));
}

module.exports = { guideYear, fillYear };
