"use client";

import { useState } from "react";
import type { Bill, BillPatch, BillStatus } from "@/lib/types";
import { fmtDate, inr, localToday } from "@/lib/format";
import { StatusBadge } from "./BillRow";
import {
  CheckIcon,
  ChevronLeftIcon,
  ClockIcon,
  NoteIcon,
  PencilIcon,
  PlusIcon,
  StoreIcon,
  TrashIcon,
  WalletIcon,
} from "./icons";

type Props = {
  bill: Bill;
  isNew: boolean;
  suppliers: string[];
  onBack: () => void;
  onSave: (patch: BillPatch) => void;
  onToggle: () => void;
  onDelete: () => void;
  onAddSupplier: (name: string) => Promise<boolean>;
};

export default function BillDetail({ bill, isNew, suppliers, onBack, onSave, onToggle, onDelete, onAddSupplier }: Props) {
  const [editing, setEditing] = useState(isNew);

  function remove() {
    if (confirm("Delete this bill and its photo? This cannot be undone.")) onDelete();
  }

  return (
    <div className="screen">
      <div className="screen-inner">
        <header className="hero bar">
          <button className="icon-btn plain" onClick={onBack} aria-label="Back">
            <ChevronLeftIcon size={26} />
          </button>
          <h1>{isNew ? "New Bill" : editing ? "Edit Bill" : "Bill Details"}</h1>
          {!editing && (
            <button className="icon-btn plain" onClick={() => setEditing(true)} aria-label="Edit bill">
              <PencilIcon size={22} />
            </button>
          )}
          {!isNew && (
            <button className="icon-btn plain" onClick={remove} aria-label="Delete bill">
              <TrashIcon size={22} />
            </button>
          )}
        </header>

        <div className="pad">
          {editing ? (
            <EditForm
              bill={bill}
              isNew={isNew}
              suppliers={suppliers}
              onAddSupplier={onAddSupplier}
              onCancel={() => (isNew ? onBack() : setEditing(false))}
              onSave={(patch) => {
                if (isNew) onSave(patch);
                else {
                  setEditing(false);
                  if (Object.keys(patch).length) onSave(patch);
                }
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
                <div className="kv"><span>Amount</span><span className={bill.amount === null ? "dim" : ""}>{bill.amount === null ? "Not added" : inr(bill.amount)}</span></div>
              </section>

              <section className="actions">
                {bill.status === "unpaid" ? (
                  <button className="btn good block" onClick={onToggle}><CheckIcon size={20} />Mark as Paid</button>
                ) : (
                  <button className="btn ghost block" onClick={onToggle}><ClockIcon size={20} />Mark as Unpaid</button>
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
                <h3><WalletIcon size={20} />Payment</h3>
                <div className={bill.status === "paid" ? "" : "muted"}>
                  {bill.status === "paid" ? `Paid on ${fmtDate(bill.paidOn)}` : "Not paid yet"}
                </div>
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

function EditForm({
  bill,
  isNew,
  suppliers,
  onAddSupplier,
  onCancel,
  onSave,
}: {
  bill: Bill;
  isNew: boolean;
  suppliers: string[];
  onAddSupplier: (name: string) => Promise<boolean>;
  onCancel: () => void;
  onSave: (patch: BillPatch) => void;
}) {
  const [status, setStatus] = useState<BillStatus>(bill.status);
  const [supplier, setSupplier] = useState(bill.supplier ?? "");
  const [typed, setTyped] = useState(""); // a new supplier name being typed
  const [amount, setAmount] = useState(bill.amount === null ? "" : String(bill.amount));
  const [billDate, setBillDate] = useState(bill.billDate);
  const [invoiceNo, setInvoiceNo] = useState(bill.invoiceNo ?? "");
  const [note, setNote] = useState(bill.note ?? "");

  async function addTyped() {
    const name = typed.trim();
    if (name && (await onAddSupplier(name))) {
      setSupplier(name);
      setTyped("");
    }
  }

  function save() {
    const amt = amount.trim() === "" ? null : Number(amount.replace(/,/g, ""));
    if (amt !== null && (!Number.isFinite(amt) || amt < 0)) {
      alert("Please type the amount as a number, like 12500");
      return;
    }
    const patch: BillPatch = {};
    if (status !== bill.status) {
      patch.status = status;
      if (status === "paid") patch.paidOn = localToday();
    }
    if ((supplier.trim() || null) !== bill.supplier) patch.supplier = supplier.trim() || null;
    if (amt !== bill.amount) patch.amount = amt;
    if (billDate && billDate !== bill.billDate) patch.billDate = billDate;
    if ((invoiceNo.trim() || null) !== bill.invoiceNo) patch.invoiceNo = invoiceNo.trim() || null;
    if ((note.trim() || null) !== bill.note) patch.note = note.trim() || null;
    onSave(patch);
  }

  return (
    <>
      {isNew && (
        <div className="saved-note card pull" style={{ marginBottom: 12 }}>
          Photo saved as an unpaid bill. Everything below is optional, you can fill it in later.
        </div>
      )}
      <section className={"card form" + (isNew ? "" : " pull")}>
        <label>Status</label>
        <div className="seg">
          <button className={status === "unpaid" ? "on unpaid" : ""} onClick={() => setStatus("unpaid")}><ClockIcon size={18} />Unpaid</button>
          <button className={status === "paid" ? "on paid" : ""} onClick={() => setStatus("paid")}><CheckIcon size={18} />Paid</button>
        </div>

        <label>Supplier</label>
        {suppliers.length > 0 && (
          <div className="chips">
            {suppliers.map((s) => (
              <button key={s} className={"chip" + (supplier === s ? " on" : "")} onClick={() => setSupplier(supplier === s ? "" : s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="add-sup tight">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTyped();
              }
            }}
            placeholder={suppliers.length ? "New supplier name" : "Type the supplier name"}
            aria-label="New supplier name"
          />
          <button className="btn" onClick={addTyped} disabled={!typed.trim()}>
            <PlusIcon size={18} />Add
          </button>
        </div>
        {supplier && !suppliers.includes(supplier) && <div className="muted">Selected: {supplier}</div>}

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

        <label>Bill number</label>
        <input value={invoiceNo} onChange={(e) => setInvoiceNo(e.target.value)} placeholder="Optional" />
        <label>Note</label>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />

        <div className="form-foot">
          <button className="btn ghost" onClick={onCancel}>{isNew ? "Skip" : "Cancel"}</button>
          <button className="btn" onClick={save}>{isNew ? "Done" : "Save"}</button>
        </div>
      </section>
    </>
  );
}
