"use client";

import type { Bill } from "@/lib/types";
import { fmtDateShort, inr } from "@/lib/format";
import { ClockIcon, CheckIcon } from "./icons";

export function StatusBadge({ status }: { status: Bill["status"] }) {
  return status === "paid" ? (
    <span className="badge paid"><CheckIcon size={14} />Paid</span>
  ) : (
    <span className="badge unpaid"><ClockIcon size={14} />Unpaid</span>
  );
}

/** A compact line in a list. Everything else (photo, mark paid, delete) lives on the bill's details page. */
export default function BillRow({ bill: b, onOpen }: { bill: Bill; onOpen: () => void }) {
  return (
    <button className="row" onClick={onOpen}>
      <span className={"row-sup" + (b.supplier ? "" : " dim")}>{b.supplier ?? "Supplier not set"}</span>
      <span className={"row-amt" + (b.amount === null ? " dim" : "")}>{b.amount === null ? "No amount" : inr(b.amount)}</span>
      <span className="row-meta">
        {b.invoiceNo && <span>Bill No. {b.invoiceNo}</span>}
        <span>Bill date: {fmtDateShort(b.billDate)}</span>
        {b.status === "paid" && <span>Paid date: {fmtDateShort(b.paidOn)}</span>}
      </span>
      <StatusBadge status={b.status} />
    </button>
  );
}
