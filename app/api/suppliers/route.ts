import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { cleanText } from "@/lib/bills";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const rows = await query(`select name from suppliers order by lower(name)`);
    return Response.json({ suppliers: rows.map((r) => r.name as string) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load suppliers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  if (!name) return Response.json({ error: "Please type a supplier name" }, { status: 400 });

  try {
    await query(`insert into suppliers (name) values ($1) on conflict (name) do nothing`, [name]);
    return Response.json({ name }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not add the supplier" }, { status: 500 });
  }
}

// Rename a supplier (also renames it on all of its bills).
export async function PATCH(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  const newName = cleanText(body.newName, 100);
  if (!name || !newName) return Response.json({ error: "Please type a supplier name" }, { status: 400 });

  try {
    const done = await query(`update suppliers set name = $2 where name = $1 returning name`, [name, newName]);
    if (!done.length) return Response.json({ error: "Supplier not found" }, { status: 404 });
    await query(`update bills set supplier = $2 where supplier = $1`, [name, newName]);
    return Response.json({ name: newName });
  } catch (e) {
    if (String(e).includes("duplicate key")) {
      return Response.json({ error: "A supplier with that name already exists" }, { status: 409 });
    }
    console.error(e);
    return Response.json({ error: "Could not rename the supplier" }, { status: 500 });
  }
}

// Remove a supplier, but only if no bill uses it.
export async function DELETE(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const body = await req.json().catch(() => ({}));
  const name = cleanText(body.name, 100);
  if (!name) return Response.json({ error: "Supplier not found" }, { status: 400 });

  try {
    const used = await query(`select count(*)::int as n from bills where supplier = $1`, [name]);
    const n = Number(used[0]?.n ?? 0);
    if (n > 0) {
      return Response.json(
        { error: `${n} ${n === 1 ? "bill uses" : "bills use"} this supplier. Change those bills first.` },
        { status: 409 },
      );
    }
    await query(`delete from suppliers where name = $1`, [name]);
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not remove the supplier" }, { status: 500 });
  }
}
