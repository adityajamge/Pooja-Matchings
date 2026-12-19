export type BillStatus = "paid" | "unpaid";

export type Bill = {
  id: string;
  thumbUrl: string;
  fullUrl: string;
  supplier: string | null;
  invoiceNo: string | null;
  amount: number | null;
  billDate: string; // YYYY-MM-DD
  status: BillStatus;
  paidOn: string | null; // YYYY-MM-DD
  note: string | null;
  createdAt: string;
};

export type BillPatch = Partial<{
  supplier: string | null;
  invoiceNo: string | null;
  amount: number | null;
  billDate: string;
  status: BillStatus;
  paidOn: string | null;
  note: string | null;
}>;
