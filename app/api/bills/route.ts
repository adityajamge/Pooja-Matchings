import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { UPLOAD_FOLDER } from "@/lib/cloudinary";
import { canonicalSupplier } from "@/lib/suppliers";
import { BILL_COLUMNS, cleanText, isDate, todayIST, toBill } from "@/lib/bills";

export async function GET() {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const rows = await query(
      `select ${BILL_COLUMNS} from bills order by bill_date desc, created_at desc`,
    );
    return Response.json({ bills: rows.map(toBill) });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load bills" }, { status: 500 });
  }
}

// Create a bill (called when Save is pressed, after its photo has been uploaded). Only the photo is required.
export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const b = await req.json().catch(() => ({}));
  const imageId = typeof b.imageId === "string" ? b.imageId : "";
  if (!imageId.startsWith(UPLOAD_FOLDER + "/")) {
    return Response.json({ error: "Missing photo" }, { status: 400 });
  }
  const billDate = isDate(b.billDate) ? b.billDate : todayIST();
  const amount = typeof b.amount === "number" && b.amount >= 0 ? b.amount : null;
  const status = b.status === "paid" ? "paid" : "unpaid";
  const paidOn = status === "paid" ? (isDate(b.paidOn) ? b.paidOn : todayIST()) : null;

  try {
    const supplierName = cleanText(b.supplier, 100);
    const supplier = supplierName ? await canonicalSupplier(supplierName) : null;
    const rows = await query(
      `insert into bills (image_id, supplier, invoice_no, amount, bill_date, status, paid_on, note)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       returning ${BILL_COLUMNS}`,
      [imageId, supplier, cleanText(b.invoiceNo, 60), amount, billDate, status, paidOn, cleanText(b.note, 500)],
    );
    return Response.json({ bill: toBill(rows[0]) }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not save the bill" }, { status: 500 });
  }
}
