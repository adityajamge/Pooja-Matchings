import type { Bill } from "./types";

export type StatusFilter = "all" | "unpaid" | "paid" | "noamount";
export type BillFilter = { status: StatusFilter; supplier: string; q: string };

export const EMPTY_FILTER: BillFilter = { status: "all", supplier: "", q: "" };

export function applyFilter(bills: Bill[], f: BillFilter): Bill[] {
  const q = f.q.trim().toLowerCase();
  return bills.filter((b) => {
    if (f.status === "unpaid" && b.status !== "unpaid") return false;
    if (f.status === "paid" && b.status !== "paid") return false;
    if (f.status === "noamount" && b.amount !== null) return false;
    if (f.supplier && b.supplier !== f.supplier) return false;
    if (q) {
      const hay = [b.supplier, b.invoiceNo, b.note, b.amount === null ? "" : String(b.amount)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
