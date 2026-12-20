"use client";

import type { Bill } from "@/lib/types";
import { applyFilter, type BillFilter, type StatusFilter } from "@/lib/filter";
import BillRow from "../BillRow";
import SupplierSelect from "../SupplierSelect";
import { BillsIcon, SearchIcon } from "../icons";

type Props = {
  bills: Bill[];
  suppliers: string[];
  filter: BillFilter;
  setFilter: (f: BillFilter) => void;
  onOpen: (id: string) => void;
  onToggle: (b: Bill) => unknown;
  onDelete: (b: Bill) => unknown;
};

export default function AllBills({ bills, suppliers, filter, setFilter, onOpen, onToggle, onDelete }: Props) {
  const shown = applyFilter(bills, filter);
  const count = (s: StatusFilter) => applyFilter(bills, { ...filter, status: s, q: "" }).length;
  const pill = (s: StatusFilter, label: string) => (
    <button className={filter.status === s ? "on" : ""} onClick={() => setFilter({ ...filter, status: s })}>
      {label} ({count(s)})
    </button>
  );

  return (
    <div className="pad flow">
      <div className="pills">
        {pill("all", "All")}
        {pill("unpaid", "Unpaid")}
        {pill("paid", "Paid")}
        {pill("noamount", "No amount")}
      </div>

      <div className="searchbar">
        <label className="search">
          <SearchIcon size={20} />
          <input
            type="search"
            value={filter.q}
            onChange={(e) => setFilter({ ...filter, q: e.target.value })}
            placeholder="Search bills"
            aria-label="Search bills"
          />
        </label>
        {suppliers.length > 0 && (
          <SupplierSelect
            suppliers={suppliers}
            value={filter.supplier}
            onChange={(name) => setFilter({ ...filter, supplier: name })}
            placeholder="All suppliers"
            clearLabel="All suppliers"
            clearFirst
            ariaLabel="Filter by supplier"
          />
        )}
      </div>

      {shown.length === 0 ? (
        <div className="empty">
          <div className="ring"><BillsIcon size={30} /></div>
          <b>{bills.length === 0 ? "No bills yet" : "No bills found"}</b>
          {bills.length === 0 ? "Tap Add Bill and take a photo of a supplier bill." : "Try a different filter or search."}
        </div>
      ) : (
        <div className="list">
          {shown.map((b) => (
            <BillRow key={b.id} bill={b} onOpen={() => onOpen(b.id)} onToggle={() => onToggle(b)} onDelete={() => onDelete(b)} />
          ))}
        </div>
      )}
    </div>
  );
}
