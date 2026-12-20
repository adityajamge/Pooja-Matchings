"use client";

import type { Bill, BillPatch } from "@/lib/types";
import { localToday } from "@/lib/format";
import { ChevronLeftIcon } from "./icons";
import { EditForm } from "./BillDetail";

type Props = {
  /** Local preview of the photo. Nothing has been uploaded yet. */
  photoUrl: string;
  position: number;
  total: number;
  suppliers: string[];
  /** True while Save is running: the Back arrow is locked so the photo is not abandoned halfway. */
  saving: boolean;
  onAddSupplier: (name: string) => Promise<string | null>;
  onRefreshSuppliers: () => void;
  onSave: (patch: BillPatch) => unknown;
  onSkip: () => void;
  onBack: () => void;
};

/** A photo that has been taken but not saved yet. It is uploaded only when Save is pressed. */
export default function NewBill({ photoUrl, position, total, suppliers, saving, onAddSupplier, onRefreshSuppliers, onSave, onSkip, onBack }: Props) {
  // A blank bill for the form to start from.
  const blank: Bill = {
    id: "new",
    thumbUrl: photoUrl,
    fullUrl: photoUrl,
    supplier: null,
    invoiceNo: null,
    amount: null,
    billDate: localToday(),
    status: "unpaid",
    paidOn: null,
    note: null,
    createdAt: "",
  };

  return (
    <div className="screen">
      <div className="screen-inner">
        <header className="hero bar">
          <button className="icon-btn plain" onClick={onBack} aria-label="Back" disabled={saving}>
            <ChevronLeftIcon size={26} />
          </button>
          <h1>{total > 1 ? `New Bill (${position} of ${total})` : "New Bill"}</h1>
        </header>

        <div className="pad">
          <section className="card pull draft-photo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoUrl} alt="Bill photo" />
            <div className="muted">Not saved yet. Press Save to keep this bill.</div>
          </section>

          <EditForm
            bill={blank}
            saveLabel="Save"
            cancelLabel={total > 1 ? "Skip" : "Cancel"}
            suppliers={suppliers}
            onAddSupplier={onAddSupplier}
            onRefreshSuppliers={onRefreshSuppliers}
            onCancel={onSkip}
            onSave={onSave}
          />
        </div>
      </div>
    </div>
  );
}
