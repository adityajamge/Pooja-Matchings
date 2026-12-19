import { imageUrl } from "./cloudinary";
import type { Bill } from "./types";

// bill_date / paid_on are cast to text so they stay plain "YYYY-MM-DD" (no timezone shifts).
export const BILL_COLUMNS = `id, image_id, supplier, invoice_no, amount::float8 as amount,
  to_char(bill_date, 'YYYY-MM-DD') as bill_date, status,
  to_char(paid_on, 'YYYY-MM-DD') as paid_on, note, created_at`;

type Row = Record<string, unknown>;

export function toBill(r: Row): Bill {
  const imageId = r.image_id as string;
  return {
    id: r.id as string,
    thumbUrl: imageUrl(imageId, "thumb"),
    fullUrl: imageUrl(imageId, "full"),
    supplier: (r.supplier as string) ?? null,
    invoiceNo: (r.invoice_no as string) ?? null,
    amount: r.amount === null || r.amount === undefined ? null : Number(r.amount),
    billDate: r.bill_date as string,
    status: r.status as Bill["status"],
    paidOn: (r.paid_on as string) ?? null,
    note: (r.note as string) ?? null,
    createdAt: new Date(r.created_at as string).toISOString(),
  };
}

/** Today's date in India (the server runs in UTC, the shop does not). */
export function todayIST(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

export const isDate = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const isUuid = (v: unknown): v is string =>
  typeof v === "string" &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export function cleanText(v: unknown, max = 200): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().slice(0, max);
  return s === "" ? null : s;
}
