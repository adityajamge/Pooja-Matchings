"use client";

import { useState } from "react";
import type { Bill, BillPatch, BillStatus } from "@/lib/types";
import { localToday } from "@/lib/format";

type Props = {
  bill: Bill;
  isNew: boolean;
  suppliers: string[];
  onSave: (patch: BillPatch) => void;
  onDelete: () => void;
  onClose: () => void;
  onAddSupplier: (name: string) => Promise<string | null>;
};

export default function BillSheet({ bill, isNew, suppliers, onSave, onDelete, onClose, onAddSupplier }: Props) {
  const [status, setStatus] = useState<BillStatus>(bill.status);
  const [supplier, setSupplier] = useState(bill.supplier ?? "");
  const [amount, setAmount] = useState(bill.amount === null ? "" : String(bill.amount));
  const [billDate, setBillDate] = useState(bill.billDate);
  const [invoiceNo, setInvoiceNo] = useState(bill.invoiceNo ?? "");
  const [note, setNote] = useState(bill.note ?? "");
  const [newSupplier, setNewSupplier] = useState("");
  const [showMore, setShowMore] = useState(Boolean(bill.invoiceNo || bill.note));

  async function addSupplier() {
    const name = await onAddSupplier(newSupplier);
    if (name) {
      setSupplier(name);
      setNewSupplier("");
    }
  }

  function save() {
    const patch: BillPatch = {};
    if (status !== bill.status) {
      patch.status = status;
      if (status === "paid") patch.paidOn = localToday();
    }
    if ((supplier.trim() || null) !== bill.supplier) patch.supplier = supplier.trim() || null;
    const amt = amount.trim() === "" ? null : Number(amount.replace(/,/g, ""));
    if (amt !== null && (!Number.isFinite(amt) || amt < 0)) {
      alert("Please type the amount as a number, like 12500");
      return;
    }
    if (amt !== bill.amount) patch.amount = amt;
    if (billDate && billDate !== bill.billDate) patch.billDate = billDate;
    if ((invoiceNo.trim() || null) !== bill.invoiceNo) patch.invoiceNo = invoiceNo.trim() || null;
    if ((note.trim() || null) !== bill.note) patch.note = note.trim() || null;
    onSave(patch);
  }

  function remove() {
    if (confirm("Delete this bill and its photo? This cannot be undone.")) onDelete();
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="sheet-head">
          <b>{isNew ? "Bill saved ✔" : "Bill details"}</b>
          <button className="x" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {isNew && <p className="muted">Everything below is optional. You can fill it in later.</p>}

        <a href={bill.fullUrl} target="_blank" rel="noreferrer" className="photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={bill.fullUrl} alt="Bill photo" />
          <span>Tap to open full size</span>
        </a>

        <div className="seg">
          <button className={status === "unpaid" ? "on unpaid" : ""} onClick={() => setStatus("unpaid")}>Unpaid</button>
          <button className={status === "paid" ? "on paid" : ""} onClick={() => setStatus("paid")}>Paid ✓</button>
        </div>

        <label>Supplier</label>
        <div className="chips">
          {suppliers.map((s) => (
            <button key={s} className={"chip" + (supplier === s ? " on" : "")} onClick={() => setSupplier(supplier === s ? "" : s)}>
              {s}
            </button>
          ))}
        </div>
        <div className="inline">
          <input value={newSupplier} onChange={(e) => setNewSupplier(e.target.value)} placeholder="Other supplier – type name" />
          <button className="ghost" onClick={addSupplier} disabled={!newSupplier.trim()}>Add</button>
        </div>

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

        {showMore ? (
          <>
            <label>Bill number</label>
            <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} />
            <label>Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} />
          </>
        ) : (
          <button className="link" onClick={() => setShowMore(true)}>+ Bill number / note</button>
        )}

        <div className="sheet-foot">
          {!isNew && <button className="ghost danger" onClick={remove}>Delete</button>}
          <span style={{ flex: 1 }} />
          <button className="primary" onClick={save}>{isNew ? "Done" : "Save"}</button>
        </div>
      </div>
    </div>
  );
}
