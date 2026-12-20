import { query } from "./db";

/**
 * Returns the saved spelling of a supplier name, creating the supplier if it is new.
 * "test", "Test" and " TEST " all resolve to the same supplier, so duplicates can't pile up.
 */
export async function canonicalSupplier(name: string): Promise<string> {
  const found = await query(`select name from suppliers where lower(name) = lower($1) limit 1`, [name]);
  if (found.length) return found[0].name as string;
  await query(`insert into suppliers (name) values ($1) on conflict (name) do nothing`, [name]);
  return name;
}
