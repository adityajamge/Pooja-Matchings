// Erases ALL bill data: every bill photo in Cloudinary and every row in the Neon database.
//
//   npm run reset-data              -> shows what would be deleted, then asks you to type DELETE
//   npm run reset-data -- --dry-run -> only shows what would be deleted, changes nothing
//
// It cannot be undone. It only touches:
//   - Cloudinary: images under the "pooja-bills/" folder (the folder this app uploads to).
//     Anything else in the same Cloudinary account is left alone.
//   - Neon: the rows of this app's two tables, "bills" and "suppliers". The tables themselves stay,
//     so the running app keeps working. Other tables in the database are left alone.

import readline from "node:readline/promises";
import { v2 as cloudinary } from "cloudinary";
import { neon } from "@neondatabase/serverless";

const FOLDER = "pooja-bills/";
const dryRun = process.argv.includes("--dry-run");

const need = ["DATABASE_URL", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];
const missing = need.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing in .env: ${missing.join(", ")}`);
  process.exit(1);
}

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});
const sql = neon(process.env.DATABASE_URL);
const dbHost = new URL(process.env.DATABASE_URL).host;

async function listImages() {
  const ids = [];
  let next;
  do {
    const res = await cloudinary.api.resources({
      resource_type: "image",
      type: "authenticated",
      prefix: FOLDER,
      max_results: 500,
      next_cursor: next,
    });
    ids.push(...res.resources.map((r) => r.public_id));
    next = res.next_cursor;
  } while (next);
  return ids;
}

async function countRows(table) {
  try {
    const rows = await sql.query(`select count(*)::int as n from ${table}`);
    return rows[0].n;
  } catch (e) {
    if (String(e.message).includes("does not exist")) return null; // table not created yet
    throw e;
  }
}

const images = await listImages();
const bills = await countRows("bills");
const suppliers = await countRows("suppliers");

console.log("");
console.log("This will permanently delete:");
console.log(`  Cloudinary (${process.env.CLOUDINARY_CLOUD_NAME}): ${images.length} bill photo(s) in "${FOLDER}"`);
console.log(`  Neon (${dbHost}): ${bills ?? 0} bill(s) and ${suppliers ?? 0} supplier(s)`);
console.log("");

if (dryRun) {
  console.log("Dry run: nothing was deleted.");
  process.exit(0);
}
if (images.length === 0 && !bills && !suppliers) {
  console.log("There is nothing to delete.");
  process.exit(0);
}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question('This cannot be undone. Type DELETE (in capitals) to continue: ');
rl.close();
if (answer.trim() !== "DELETE") {
  console.log("Cancelled. Nothing was deleted.");
  process.exit(0);
}

// 1. Photos first, in batches (Cloudinary deletes at most 1000 per call and says when more remain).
if (images.length) {
  let partial = true;
  let deleted = 0;
  while (partial) {
    const res = await cloudinary.api.delete_resources_by_prefix(FOLDER, {
      resource_type: "image",
      type: "authenticated",
      invalidate: true,
    });
    deleted += Object.values(res.deleted ?? {}).filter((v) => v === "deleted").length;
    partial = Boolean(res.partial);
  }
  console.log(`Cloudinary: deleted ${deleted} photo(s).`);
  try {
    await cloudinary.api.delete_folder(FOLDER.replace(/\/$/, ""));
  } catch {
    // The empty folder may not exist as a separate entry. That's fine.
  }
}

// 2. Then the database rows. TRUNCATE keeps the tables, so the running app does not need a restart.
for (const table of ["bills", "suppliers"]) {
  if ((table === "bills" ? bills : suppliers) === null) continue;
  await sql.query(`truncate table ${table} restart identity`);
}
console.log("Neon: deleted all bills and suppliers.");
console.log("\nDone. The app is now empty.");
