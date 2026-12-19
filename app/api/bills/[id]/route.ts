import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { deleteImage } from "@/lib/cloudinary";
import { BILL_COLUMNS, cleanText, isDate, isUuid, todayIST, toBill } from "@/lib/bills";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;

  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Bad id" }, { status: 400 });
  const b = await req.json().catch(() => ({}));

  // Only the fields that were sent are changed.
  const sets: string[] = [];
  const values: unknown[] = [];
  const add = (column: string, value: unknown) => {
    values.push(value);
    sets.push(`${column} = $${values.length}`);
  };

  if ("supplier" in b) add("supplier", cleanText(b.supplier, 100));
  if ("invoiceNo" in b) add("invoice_no", cleanText(b.invoiceNo, 60));
  if ("note" in b) add("note", cleanText(b.note, 500));
  if ("amount" in b) {
    if (b.amount !== null && !(typeof b.amount === "number" && b.amount >= 0 && b.amount < 1e9)) {
      return Response.json({ error: "Bad amount" }, { status: 400 });
    }
    add("amount", b.amount);
  }
  if ("billDate" in b) {
    if (!isDate(b.billDate)) return Response.json({ error: "Bad date" }, { status: 400 });
    add("bill_date", b.billDate);
  }
  if ("status" in b) {
    if (b.status !== "paid" && b.status !== "unpaid") {
      return Response.json({ error: "Bad status" }, { status: 400 });
    }
    add("status", b.status);
    add("paid_on", b.status === "paid" ? (isDate(b.paidOn) ? b.paidOn : todayIST()) : null);
  }
  if (!sets.length) return Response.json({ error: "Nothing to change" }, { status: 400 });

  try {
    // A supplier typed on a bill becomes a saved supplier, so it shows up as a one-tap choice next time.
    const supplier = "supplier" in b ? cleanText(b.supplier, 100) : null;
    if (supplier) {
      await query(`insert into suppliers (name) values ($1) on conflict (name) do nothing`, [supplier]);
    }
    values.push(id);
    const rows = await query(
      `update bills set ${sets.join(", ")} where id = $${values.length} returning ${BILL_COLUMNS}`,
      values,
    );
    if (!rows.length) return Response.json({ error: "Bill not found" }, { status: 404 });
    return Response.json({ bill: toBill(rows[0]) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not update the bill" }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAuth();
  if (denied) return denied;

  const { id } = await params;
  if (!isUuid(id)) return Response.json({ error: "Bad id" }, { status: 400 });

  try {
    const rows = await query(`delete from bills where id = $1 returning image_id`, [id]);
    if (rows[0]?.image_id) {
      await deleteImage(rows[0].image_id as string).catch((e) => console.error("Image delete failed", e));
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not delete the bill" }, { status: 500 });
  }
}
