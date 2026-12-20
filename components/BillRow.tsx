"use client";

import type { Bill } from "@/lib/types";
import { fmtDateShort, inr } from "@/lib/format";
import Button from "./Button";
import { CheckCircleIcon, ClockIcon, CheckIcon, TrashIcon } from "./icons";

export function StatusBadge({ status }: { status: Bill["status"] }) {
  return status === "paid" ? (
    <span className="badge paid"><CheckIcon size={14} />Paid</span>
  ) : (
    <span className="badge unpaid"><ClockIcon size={14} />Unpaid</span>
  );
}

type Props = { bill: Bill; onOpen: () => void; onToggle: () => unknown; onDelete: () => unknown };

export default function BillRow({ bill: b, onOpen, onToggle, onDelete }: Props) {
  return (
    <div className="row">
      <button className="row-main" onClick={onOpen}>
        <span className="thumb">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={b.thumbUrl} alt="" loading="lazy" />
        </span>
        <span className="row-text">
          <span className={"row-sup" + (b.supplier ? "" : " dim")}>{b.supplier ?? "Supplier not set"}</span>
          <span className="row-sub">{b.invoiceNo ? `Bill No. ${b.invoiceNo}` : "No bill number"}</span>
          <span className="row-sub date">Bill date: {fmtDateShort(b.billDate)}</span>
          {b.status === "paid" && <span className="row-sub date">Paid date: {fmtDateShort(b.paidOn)}</span>}
        </span>
        <span className="row-right">
          <span className={"row-amt" + (b.amount === null ? " dim" : "")}>
            {b.amount === null ? "No amount" : inr(b.amount)}
          </span>
          <StatusBadge status={b.status} />
        </span>
      </button>
      <div className="row-actions">
        <Button
          className={"tick " + b.status}
          onClick={onToggle}
          aria-label={b.status === "paid" ? "Mark as unpaid" : "Mark as paid"}
          title={b.status === "paid" ? "Mark as unpaid" : "Mark as paid"}
        >
          <CheckCircleIcon size={30} />
        </Button>
        <Button className="trash" onClick={onDelete} aria-label="Delete bill" title="Delete bill">
          <TrashIcon size={19} />
        </Button>
      </div>
    </div>
  );
}
