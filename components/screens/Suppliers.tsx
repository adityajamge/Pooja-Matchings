"use client";

import { useEffect, useState } from "react";
import type { Bill } from "@/lib/types";
import { inr } from "@/lib/format";
import Button from "../Button";
import { useConfirm } from "../Confirm";
import { PencilIcon, PlusIcon, SearchIcon, StoreIcon } from "../icons";

type Props = {
  bills: Bill[];
  suppliers: string[];
  onPick: (name: string) => void;
  onAdd: (name: string) => Promise<string | null>;
  onRename: (name: string, newName: string) => Promise<boolean>;
  onRemove: (name: string) => Promise<boolean>;
};

export default function Suppliers({ bills, suppliers, onPick, onAdd, onRename, onRemove }: Props) {
  const confirm = useConfirm();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [working, setWorking] = useState(false); // a request from the edit dialog is running

  // The edit dialog is a history entry, so the phone's Back button closes it (instead of leaving the screen).
  useEffect(() => {
    const onPop = () => {
      if (!window.history.state?.pmDialog) setEditing(null);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function openEdit(s: string) {
    window.history.pushState({ pmDialog: true }, "");
    setEditing(s);
    setNewName(s);
  }

  function closeEdit() {
    if (window.history.state?.pmDialog) window.history.back(); // the popstate handler closes it
    else setEditing(null);
  }

  async function add() {
    const name = prompt("Supplier name")?.trim();
    if (!name) return; // cancelled or left empty
    if (await onAdd(name)) setQ(""); // clear the search so the new supplier is visible
  }

  const needle = q.trim().toLowerCase();
  const shown = needle ? suppliers.filter((s) => s.toLowerCase().includes(needle)) : suppliers;

  return (
    <div className="pad flow">
      <div className="add-sup">
        <label className="search">
          <SearchIcon size={20} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" aria-label="Search suppliers" />
        </label>
        <Button className="btn" onClick={add}><PlusIcon size={18} />Add</Button>
      </div>

      {suppliers.length === 0 ? (
        <div className="empty">
          <div className="ring"><StoreIcon size={30} /></div>
          <b>No suppliers yet</b>
          Tap Add to create a supplier, or pick one when you save a bill. It will appear here for next time.
        </div>
      ) : shown.length === 0 ? (
        <div className="empty">
          <div className="ring"><SearchIcon size={30} /></div>
          <b>No supplier matches &ldquo;{q.trim()}&rdquo;</b>
          Check the spelling, or tap Add to create it.
        </div>
      ) : (
        <div className="list">
          {shown.map((s) => {
            const mine = bills.filter((b) => b.supplier === s);
            const open = mine.filter((b) => b.status === "unpaid");
            const owe = open.reduce((t, b) => t + (b.amount ?? 0), 0);
            return (
              <div className="sup-row" key={s}>
                <button className="sup-main" onClick={() => onPick(s)}>
                  <span className="sup-ico"><StoreIcon size={24} /></span>
                  <span className="sup-info">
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
                </button>
                <button
                  className="edit-btn"
                  aria-label={`Edit ${s}`}
                  onClick={() => openEdit(s)}
                >
                  <PencilIcon size={19} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <div className="backdrop" onClick={() => !working && closeEdit()}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>Edit supplier</h3>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Supplier name" autoFocus />
            <div className="form-foot">
              <Button
                className="btn danger"
                disabled={working}
                onClick={async () => {
                  const yes = await confirm({
                    title: "Remove supplier?",
                    message: `${editing} will be removed. This only works if no bill uses it.`,
                    confirmLabel: "Remove",
                    danger: true,
                  });
                  if (!yes) return;
                  setWorking(true);
                  try {
                    if (await onRemove(editing)) closeEdit();
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                Remove
              </Button>
              <Button
                className="btn"
                disabled={working || !newName.trim() || newName.trim() === editing}
                onClick={async () => {
                  setWorking(true);
                  try {
                    if (await onRename(editing, newName.trim())) closeEdit();
                  } finally {
                    setWorking(false);
                  }
                }}
              >
                Save
              </Button>
            </div>
            <button className="btn ghost block" style={{ marginTop: 10 }} disabled={working} onClick={closeEdit}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
