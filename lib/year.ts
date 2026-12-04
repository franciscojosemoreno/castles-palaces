/**
 * `{year}` in a meta_title / meta_description (castles, tours, guides) is the year of the guide, not a fixed
 * date: it becomes the year of the build, like the default title in the castle page ("... Visitor Guide <year>").
 * A real date inside a meta ("newly opened in 2026", "Valid March 28–November 8, 2026") stays written by hand.
 * scripts/check-year-placeholder.mjs fails the build when a `{year}` is left in the data or in the built HTML.
 */
export function fillYear<T extends string | undefined | null>(text: T): T {
  if (typeof text !== 'string') return text;
  return text.replace(/\{year\}/g, String(new Date().getFullYear())) as T;
}
