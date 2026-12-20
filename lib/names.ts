// Plain TypeScript with no imports, so the browser, the server and the cleanup script can all use it.

/**
 * Supplier names are stored with the first letter of every word capital and the rest small:
 *   "ASHAPURA TEXTILE", "ashapura textile", "aShapura TEXtile"  ->  "Ashapura Textile"
 * A new word starts after a space, "-", "/", "(", "&" or ".", so "m.g. textiles" becomes "M.G. Textiles".
 * An apostrophe does not start a word: "pooja's" becomes "Pooja's".
 */
export function formatSupplierName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/(^|[\s\-/(&.])(\p{L})/gu, (_match, before: string, letter: string) => before + letter.toUpperCase());
}
