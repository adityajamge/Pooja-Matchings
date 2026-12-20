"use client";

import type { Bill } from "@/lib/types";
import { inr } from "@/lib/format";
import BillRow from "../BillRow";
import { CameraIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, LayersIcon } from "../icons";

type Props = {
  bills: Bill[];
  onOpen: (id: string) => void;
  onToggle: (b: Bill) => unknown;
  onDelete: (b: Bill) => unknown;
  showUnpaid: () => void;
  showNoAmount: () => void;
};

export default function Home({ bills, onOpen, onToggle, onDelete, showUnpaid, showNoAmount }: Props) {
  const unpaid = bills.filter((b) => b.status === "unpaid");
  const paid = bills.filter((b) => b.status === "paid");
  const toPay = unpaid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const paidSum = paid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const unpaidNoAmt = unpaid.filter((b) => b.amount === null).length;
  const noAmount = bills.filter((b) => b.amount === null).length;
  const oldestFirst = [...unpaid].sort((a, b) => a.billDate.localeCompare(b.billDate)).slice(0, 6);

  return (
    <div className="pad pull">
      <section className="summary">
        <div>
          <div className="label">Total payable</div>
          <div className="big">{inr(toPay)}</div>
        </div>
        <div className="rt">
          <div className="label">Paid so far</div>
          <span className="pill">{inr(paidSum)}</span>
        </div>
      </section>
      {unpaidNoAmt > 0 && (
        <div className="muted summary-note">
          {unpaidNoAmt} unpaid {unpaidNoAmt === 1 ? "bill has" : "bills have"} no amount yet, so the total is higher than shown.
        </div>
      )}

      <section className="stats">
        <div className="stat ok"><span className="ico"><CheckCircleIcon size={18} />Paid</span><b>{paid.length} {paid.length === 1 ? "bill" : "bills"}</b></div>
        <div className="stat bad"><span className="ico"><ClockIcon size={18} />Unpaid</span><b>{unpaid.length} {unpaid.length === 1 ? "bill" : "bills"}</b></div>
        <div className="stat all"><span className="ico"><LayersIcon size={18} />Total</span><b>{bills.length} {bills.length === 1 ? "bill" : "bills"}</b></div>
      </section>

      {noAmount > 0 && (
        <button className="alert" onClick={showNoAmount}>
          <span>{noAmount} {noAmount === 1 ? "bill needs" : "bills need"} an amount</span>
          <ChevronRightIcon size={20} />
        </button>
      )}

      {bills.length === 0 ? (
        <div className="empty">
          <div className="ring"><CameraIcon size={30} /></div>
          <b>No bills yet</b>
          Tap Add Bill below and take a photo of a supplier bill.
        </div>
      ) : unpaid.length === 0 ? (
        <div className="empty">
          <div className="ring"><CheckCircleIcon size={30} /></div>
          <b>All bills are paid</b>
          Nothing is waiting for payment.
        </div>
      ) : (
        <>
          <div className="section-head">
            <h2>Unpaid bills</h2>
            <button className="link" onClick={showUnpaid}>View all</button>
          </div>
          <div className="list">
            {oldestFirst.map((b) => (
              <BillRow key={b.id} bill={b} onOpen={() => onOpen(b.id)} onToggle={() => onToggle(b)} onDelete={() => onDelete(b)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
