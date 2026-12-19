"use client";

import { useState } from "react";
import type { Bill } from "@/lib/types";
import { inr } from "@/lib/format";
import { ChevronRightIcon, PencilIcon, PlusIcon, StoreIcon } from "../icons";

type Props = {
  bills: Bill[];
  suppliers: string[];
  onPick: (name: string) => void;
  onAdd: (name: string) => Promise<boolean>;
  onRename: (name: string, newName: string) => Promise<boolean>;
  onRemove: (name: string) => Promise<boolean>;
};

export default function Suppliers({ bills, suppliers, onPick, onAdd, onRename, onRemove }: Props) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState("");

  async function add() {
    if (await onAdd(name)) setName("");
  }

  return (
    <div className="pad flow">
      <form
        className="add-sup"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New supplier name" aria-label="New supplier name" />
        <button className="btn" disabled={!name.trim()}><PlusIcon size={18} />Add</button>
      </form>

      {suppliers.length === 0 ? (
        <div className="empty">
          <div className="ring"><StoreIcon size={30} /></div>
          <b>No suppliers yet</b>
          Add a supplier above, or type one when you open a bill. It will appear here for next time.
        </div>
      ) : (
        <div className="list">
          {suppliers.map((s) => {
            const mine = bills.filter((b) => b.supplier === s);
            const open = mine.filter((b) => b.status === "unpaid");
            const owe = open.reduce((t, b) => t + (b.amount ?? 0), 0);
            return (
              <div className="sup-row" key={s}>
                <button className="sup-main" onClick={() => onPick(s)}>
                  <span className="sup-ico"><StoreIcon size={24} /></span>
                  <span style={{ minWidth: 0 }}>
                    <span className="sup-name">{s}</span>
                    <span className="muted">
                      {mine.length} {mine.length === 1 ? "bill" : "bills"} · {open.length} unpaid
                    </span>
                  </span>
                  <span className="sup-right">
                    {open.length === 0 ? (
                      <span className="green">{mine.length ? "All paid" : "No bills"}</span>
                    ) : (
                      <span className="red">{owe > 0 ? inr(owe) : "No amount"}</span>
                    )}
                    <small className="muted">to pay</small>
                  </span>
                  <ChevronRightIcon size={18} />
                </button>
                <button
                  className="edit-btn"
                  aria-label={`Edit ${s}`}
                  onClick={() => {
                    setEditing(s);
                    setNewName(s);
                  }}
                >
                  <PencilIcon size={19} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="backdrop" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Edit supplier</h3>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Supplier name" autoFocus />
            <div className="form-foot">
              <button
                className="btn danger"
                onClick={async () => {
                  if (confirm(`Remove ${editing}? This only works if no bill uses it.`) && (await onRemove(editing))) setEditing(null);
                }}
              >
                Remove
              </button>
              <button
                className="btn"
                disabled={!newName.trim() || newName.trim() === editing}
                onClick={async () => {
                  if (await onRename(editing, newName.trim())) setEditing(null);
                }}
              >
                Save
              </button>
            </div>
            <button className="btn ghost block" style={{ marginTop: 10 }} onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
