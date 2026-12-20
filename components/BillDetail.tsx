"use client";

import { useEffect, useState } from "react";
import type { Bill, BillPatch, BillStatus } from "@/lib/types";
import { fmtDate, inr, localToday } from "@/lib/format";
import { StatusBadge } from "./BillRow";
import SupplierSelect from "./SupplierSelect";
import Button from "./Button";
import {
  CheckIcon,
  ChevronLeftIcon,
  ClockIcon,
  NoteIcon,
  PencilIcon,
  StoreIcon,
  TrashIcon,
} from "./icons";

type Props = {
  bill: Bill;
  suppliers: string[];
  onBack: () => void;
  onSave: (patch: BillPatch) => Promise<boolean>;
  onToggle: () => unknown;
  onDelete: () => unknown;
  onAddSupplier: (name: string) => Promise<string | null>;
  onRefreshSuppliers: () => void;
};

export default function BillDetail({ bill, suppliers, onBack, onSave, onToggle, onDelete, onAddSupplier, onRefreshSuppliers }: Props) {
  const [editing, setEditing] = useState(false);

  async function remove() {
    if (confirm("Delete this bill and its photo? This cannot be undone.")) await onDelete();
  }

  return (
    <div className="screen">
      <div className="screen-inner">
        <header className="hero bar">
          <button className="icon-btn plain" onClick={onBack} aria-label="Back">
            <ChevronLeftIcon size={26} />
          </button>
          <h1>{editing ? "Edit Bill" : "Bill Details"}</h1>
          {!editing && (
            <button className="icon-btn plain" onClick={() => setEditing(true)} aria-label="Edit bill">
              <PencilIcon size={22} />
            </button>
          )}
          <Button className="icon-btn plain" onClick={remove} aria-label="Delete bill">
            <TrashIcon size={22} />
          </Button>
        </header>

        <div className="pad">
          {editing ? (
            <EditForm
              bill={bill}
              pull
              suppliers={suppliers}
              onAddSupplier={onAddSupplier}
              onRefreshSuppliers={onRefreshSuppliers}
              onCancel={() => setEditing(false)}
              onSave={async (patch) => {
                // Close the form once the server has accepted the change (or if nothing changed).
                if (Object.keys(patch).length === 0 || (await onSave(patch))) setEditing(false);
              }}
            />
          ) : (
            <>
              <section className="card pull">
                <div className="d-top">
                  <div className="who">
                    <span className="sup-ico"><StoreIcon size={24} /></span>
                    <div>
                      <div className={"name" + (bill.supplier ? "" : " dim")}>{bill.supplier ?? "Supplier not set"}</div>
                      <div className="muted">Supplier</div>
                    </div>
                  </div>
                  <StatusBadge status={bill.status} />
                </div>
                <div className="kv"><span>Bill No.</span><span className={bill.invoiceNo ? "" : "dim"}>{bill.invoiceNo ?? "Not added"}</span></div>
                <div className="kv"><span>Bill Date</span><span>{fmtDate(bill.billDate)}</span></div>
                <div className="kv"><span>Paid Date</span><span className={bill.status === "paid" ? "" : "dim"}>{bill.status === "paid" ? fmtDate(bill.paidOn) : "Not paid yet"}</span></div>
                <div className="kv"><span>Amount</span><span className={bill.amount === null ? "dim" : ""}>{bill.amount === null ? "Not added" : inr(bill.amount)}</span></div>
              </section>

              <section className="actions">
                {bill.status === "unpaid" ? (
                  <Button className="btn good block" onClick={onToggle}><CheckIcon size={20} />Mark as Paid</Button>
                ) : (
                  <Button className="btn ghost block" onClick={onToggle}><ClockIcon size={20} />Mark as Unpaid</Button>
                )}
              </section>

              <section className="card">
                <h3>Bill photo</h3>
                <a href={bill.fullUrl} target="_blank" rel="noreferrer" className="photo">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={bill.fullUrl} alt="Bill photo" />
                  Tap to open full size
                </a>
              </section>

              <section className="card">
                <h3><NoteIcon size={20} />Notes</h3>
                <div className={"notes-box" + (bill.note ? "" : " dim")}>{bill.note ?? "No notes"}</div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function EditForm({
  bill,
  pull = false,
  saveLabel = "Save",
  cancelLabel = "Cancel",
  suppliers,
  onAddSupplier,
  onRefreshSuppliers,
  onCancel,
  onSave,
}: {
  bill: Bill;
  pull?: boolean;
  saveLabel?: string;
  cancelLabel?: string;
  suppliers: string[];
  onAddSupplier: (name: string) => Promise<string | null>;
  onRefreshSuppliers: () => void;
  onCancel: () => void;
  onSave: (patch: BillPatch) => unknown;
}) {
  const [status, setStatus] = useState<BillStatus>(bill.status);
  const [supplier, setSupplier] = useState(bill.supplier ?? "");
  const [amount, setAmount] = useState(bill.amount === null ? "" : String(bill.amount));
  const [billDate, setBillDate] = useState(bill.billDate);
  const [paidOn, setPaidOn] = useState(bill.paidOn ?? localToday()); // used only while the status is Paid
  const [invoiceNo, setInvoiceNo] = useState(bill.invoiceNo ?? "");
  const [note, setNote] = useState(bill.note ?? "");
  const [saving, setSaving] = useState(false);

  // Always show the current list from the database when the form opens.
  useEffect(() => {
    onRefreshSuppliers();
  }, [onRefreshSuppliers]);

  async function save() {
    const amt = amount.trim() === "" ? null : Number(amount.replace(/,/g, ""));
    if (amt !== null && (!Number.isFinite(amt) || amt < 0)) {
      alert("Please type the amount as a number, like 12500");
      return;
    }
    const patch: BillPatch = {};
    if (status === "paid") {
      const day = paidOn || localToday();
      if (bill.status !== "paid" || day !== bill.paidOn) {
        patch.status = "paid";
        patch.paidOn = day;
      }
    } else if (bill.status !== "unpaid") {
      patch.status = "unpaid";
    }
    if ((supplier.trim() || null) !== bill.supplier) patch.supplier = supplier.trim() || null;
    if (amt !== bill.amount) patch.amount = amt;
    if (billDate && billDate !== bill.billDate) patch.billDate = billDate;
    if ((invoiceNo.trim() || null) !== bill.invoiceNo) patch.invoiceNo = invoiceNo.trim() || null;
    if ((note.trim() || null) !== bill.note) patch.note = note.trim() || null;
    setSaving(true); // Cancel is locked while the request is running
    try {
      await onSave(patch);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <section className={"card form" + (pull ? " pull" : "")}>
        <label>Status</label>
        <div className="seg">
          <button className={status === "unpaid" ? "on unpaid" : ""} onClick={() => setStatus("unpaid")}><ClockIcon size={18} />Unpaid</button>
          <button className={status === "paid" ? "on paid" : ""} onClick={() => setStatus("paid")}><CheckIcon size={18} />Paid</button>
        </div>

        <label>Supplier</label>
        <SupplierSelect suppliers={suppliers} value={supplier} onChange={setSupplier} onCreate={onAddSupplier} />

        <div className="two">
          <div>
            <label>Amount (₹)</label>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 12500" />
          </div>
          <div>
            <label>Bill date</label>
            <input type="date" value={billDate} onChange={(e) => setBillDate(e.target.value)} />
          </div>
        </div>

        {status === "paid" && (
          <>
            <label>Paid date</label>
            <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
          </>
        )}

        <label>Bill number</label>
        <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Optional" />
        <label>Note</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />

        <div className="form-foot">
          <button className="btn ghost" onClick={onCancel} disabled={saving}>{cancelLabel}</button>
          <Button className="btn" onClick={save}>{saveLabel}</Button>
        </div>
      </section>
    </>
  );
}
