// One-time cleanup: rewrites every EXISTING supplier name as Title Case
// (first letter of each word capital, the rest small), the same rule the app now applies to new names.
//
//   npm run format-suppliers -- --dry-run   -> only shows what would change
//   npm run format-suppliers                -> applies it
//
// Names that become identical are merged (for example "test" and "Test" end up as one supplier "Test"),
// and the bills that used them are updated. Nothing is deleted except the old spelling of a name.
// It is safe to run more than once.

import { neon } from "@neondatabase/serverless";
import { formatSupplierName } from "../lib/names.ts";

const dryRun = process.argv.includes("--dry-run");
if (!process.env.DATABASE_URL) {
  console.error("Missing DATABASE_URL in .env");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

// Every name in use: saved suppliers plus names that only exist on bills.
const rows = await sql.query(`
  select name from suppliers
  union
  select supplier as name from bills where supplier is not null
`);
const names = rows.map((r) => r.name);

const changes = names
  .map((from) => ({ from, to: formatSupplierName(from) }))
  .filter((c) => c.to && c.from !== c.to);

console.log(`\n${names.length} supplier name(s) found, ${changes.length} need changing:\n`);
for (const c of changes) console.log(`  "${c.from}"  ->  "${c.to}"`);

// Which of the new names are reached from more than one old name (a merge)?
const targets = new Map();
for (const n of names) {
  const t = formatSupplierName(n);
  targets.set(t, [...(targets.get(t) ?? []), n]);
}
const merges = [...targets].filter(([, from]) => from.length > 1);
if (merges.length) {
  console.log("\nThese will be merged into one supplier:");
  for (const [to, from] of merges) console.log(`  ${from.map((f) => `"${f}"`).join(" + ")}  ->  "${to}"`);
}

if (dryRun || changes.length === 0) {
  console.log(changes.length === 0 ? "\nNothing to change." : "\nDry run: nothing was changed.");
  process.exit(0);
}

for (const { from, to } of changes) {
  // Order matters: create the new name, move the bills over, and only then drop the old name.
  await sql.query(`insert into suppliers (name) values ($1) on conflict (name) do nothing`, [to]);
  const moved = await sql.query(`update bills set supplier = $2 where supplier = $1 returning id`, [from, to]);
  await sql.query(`delete from suppliers where name = $1`, [from]);
  console.log(`  done: "${from}" -> "${to}" (${moved.length} bill(s) updated)`);
}
console.log("\nFinished.");
