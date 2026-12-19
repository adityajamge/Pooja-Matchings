import { query } from "@/lib/db";
import { requireAuth } from "@/lib/session";
import { UPLOAD_FOLDER } from "@/lib/cloudinary";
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

// Create a bill right after its photo has been uploaded. Only the photo is required.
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

  try {
    const rows = await query(
      `insert into bills (image_id, supplier, amount, bill_date, status, paid_on)
       values ($1, $2, $3, $4, $5, $6)
       returning ${BILL_COLUMNS}`,
      [imageId, cleanText(b.supplier, 100), amount, billDate, status, status === "paid" ? billDate : null],
    );
    return Response.json({ bill: toBill(rows[0]) }, { status: 201 });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not save the bill" }, { status: 500 });
  }
}
