"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Bill, BillPatch } from "@/lib/types";
import { fmtDate, inr, localToday } from "@/lib/format";
import { compressImage, uploadImage } from "@/lib/client-upload";
import BillSheet from "./BillSheet";

type Tab = "unpaid" | "paid" | "all" | "noamount";
type Toast = { msg: string; undo?: () => void };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (res.status === 401) {
    // Full page load on purpose: it also clears any stale in-memory state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
    throw new Error("Please log in again");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong");
  return json as T;
}

export default function BillsApp() {
  const router = useRouter();
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [tab, setTab] = useState<Tab>("unpaid");
  const [supFilter, setSupFilter] = useState("");
  const [sheet, setSheet] = useState<{ id: string; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [loadError, setLoadError] = useState("");
  const [toast, setToast] = useState<Toast | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [b, s] = await Promise.all([
          api<{ bills: Bill[] }>("/api/bills"),
          api<{ suppliers: string[] }>("/api/suppliers"),
        ]);
        if (!alive) return;
        setBills(b.bills);
        setSuppliers(s.suppliers);
      } catch (e) {
        if (alive) setLoadError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const replaceBill = (b: Bill) => setBills((cur) => cur && cur.map((x) => (x.id === b.id ? b : x)));

  async function patchBill(id: string, patch: BillPatch) {
    const before = bills?.find((b) => b.id === id);
    if (!before) return;
    // Show the change instantly, then confirm with the server.
    setBills((cur) =>
      cur &&
      cur.map((b) =>
        b.id === id
          ? {
              ...b,
              ...patch,
              paidOn: patch.status ? (patch.status === "paid" ? (patch.paidOn ?? localToday()) : null) : b.paidOn,
            }
          : b,
      ),
    );
    try {
      const { bill } = await api<{ bill: Bill }>(`/api/bills/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      replaceBill(bill);
    } catch (e) {
      replaceBill(before);
      setToast({ msg: "Not saved: " + (e as Error).message });
    }
  }

  function toggleStatus(b: Bill) {
    const next = b.status === "paid" ? "unpaid" : "paid";
    patchBill(b.id, next === "paid" ? { status: "paid", paidOn: localToday() } : { status: "unpaid" });
    setToast({
      msg: next === "paid" ? "Marked as paid" : "Marked as unpaid",
      undo: () => patchBill(b.id, b.status === "paid" ? { status: "paid", paidOn: b.paidOn ?? localToday() } : { status: "unpaid" }),
    });
  }

  async function addFiles(files: File[], openSheet: boolean) {
    const created: Bill[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(files.length > 1 ? `Saving photo ${i + 1} of ${files.length}…` : "Saving photo…");
        const blob = await compressImage(files[i]);
        const imageId = await uploadImage(blob);
        const { bill } = await api<{ bill: Bill }>("/api/bills", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageId, billDate: localToday() }),
        });
        created.push(bill);
        setBills((cur) => (cur ? [bill, ...cur] : [bill]));
      }
      if (openSheet && created[0]) setSheet({ id: created[0].id, isNew: true });
      else if (created.length) setToast({ msg: `${created.length} bills saved as unpaid` });
    } catch (e) {
      setToast({ msg: `${created.length ? created.length + " saved, then " : ""}failed: ${(e as Error).message}` });
    } finally {
      setBusy("");
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>, openSheet: boolean) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow choosing the same photo again
    if (files.length) addFiles(files, openSheet);
  }

  async function addSupplier(name: string): Promise<string | null> {
    const clean = name.trim();
    if (!clean) return null;
    try {
      await api("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      setSuppliers((cur) => (cur.includes(clean) ? cur : [...cur, clean].sort()));
      return clean;
    } catch (e) {
      setToast({ msg: (e as Error).message });
      return null;
    }
  }

  async function deleteBill(id: string) {
    setSheet(null);
    try {
      await api(`/api/bills/${id}`, { method: "DELETE" });
      setBills((cur) => cur && cur.filter((b) => b.id !== id));
      setToast({ msg: "Bill deleted" });
    } catch (e) {
      setToast({ msg: "Not deleted: " + (e as Error).message });
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
  }

  const all = bills ?? [];
  const unpaid = all.filter((b) => b.status === "unpaid");
  const unpaidKnown = unpaid.reduce((s, b) => s + (b.amount ?? 0), 0);
  const unpaidNoAmt = unpaid.filter((b) => b.amount === null).length;
  const noAmount = all.filter((b) => b.amount === null);
  const paidCount = all.length - unpaid.length;

  const shown = all.filter(
    (b) =>
      (tab === "all" ||
        (tab === "unpaid" && b.status === "unpaid") ||
        (tab === "paid" && b.status === "paid") ||
        (tab === "noamount" && b.amount === null)) &&
      (!supFilter || b.supplier === supFilter),
  );
  const sheetBill = sheet && all.find((b) => b.id === sheet.id);

  return (
    <>
      <header className="top">
        <div>
          <h1>Pooja Matchings</h1>
          <div className="sub">Supplier bills</div>
        </div>
        <button className="ghost light" onClick={logout}>Log out</button>
      </header>

      <main className="wrap">
        {loadError && (
          <div className="notice">
            {loadError} <button className="link" onClick={() => { setLoadError(""); setReloadKey((k) => k + 1); }}>Try again</button>
          </div>
        )}

        <section className="summary">
          <div>
            <div className="big">{inr(unpaidKnown)}</div>
            <div className="muted">
              to pay · {unpaid.length} unpaid {unpaid.length === 1 ? "bill" : "bills"}
              {unpaidNoAmt > 0 && ` (${unpaidNoAmt} without amount)`}
            </div>
          </div>
          <div className="right">
            <div className="mid">{paidCount}</div>
            <div className="muted">paid</div>
          </div>
        </section>

        <div className="tabs">
          <button className={tab === "unpaid" ? "on" : ""} onClick={() => setTab("unpaid")}>Unpaid</button>
          <button className={tab === "paid" ? "on" : ""} onClick={() => setTab("paid")}>Paid</button>
          <button className={tab === "all" ? "on" : ""} onClick={() => setTab("all")}>All</button>
          <button className={tab === "noamount" ? "on" : ""} onClick={() => setTab("noamount")}>
            No amount{noAmount.length ? ` (${noAmount.length})` : ""}
          </button>
        </div>

        {suppliers.length > 0 && (
          <select className="filter" value={supFilter} onChange={(e) => setSupFilter(e.target.value)}>
            <option value="">All suppliers</option>
            {suppliers.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}

        {bills === null && !loadError && <div className="empty">Loading…</div>}
        {bills !== null && shown.length === 0 && (
          <div className="empty">
            {tab === "unpaid" && all.length > 0 ? "🎉 No unpaid bills." : all.length === 0 ? "No bills yet. Tap “Add bill” and take a photo." : "Nothing here."}
          </div>
        )}

        <div className="list">
          {shown.map((b) => (
            <article key={b.id} className={"card " + b.status}>
              <button className="thumb" onClick={() => setSheet({ id: b.id, isNew: false })} aria-label="Open bill">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.thumbUrl} alt="" loading="lazy" />
              </button>
              <button className="info" onClick={() => setSheet({ id: b.id, isNew: false })}>
                <span className={"sup" + (b.supplier ? "" : " dim")}>{b.supplier ?? "Supplier not set"}</span>
                <span className="muted">{fmtDate(b.billDate)}{b.invoiceNo ? ` · #${b.invoiceNo}` : ""}</span>
                <span className={"amt" + (b.amount === null ? " dim" : "")}>
                  {b.amount === null ? "Amount not set" : inr(b.amount)}
                </span>
                {b.status === "paid" && b.paidOn && <span className="muted">Paid on {fmtDate(b.paidOn)}</span>}
              </button>
              <button className={"status " + b.status} onClick={() => toggleStatus(b)}>
                {b.status === "paid" ? "Paid ✓" : "Mark paid"}
              </button>
            </article>
          ))}
        </div>
      </main>

      <div className="addbar">
        <button className="fab" onClick={() => cameraRef.current?.click()} disabled={!!busy}>📷 Add bill</button>
        <button className="gallery" onClick={() => galleryRef.current?.click()} disabled={!!busy}>🖼 From gallery</button>
      </div>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPick(e, true)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPick(e, false)} />

      {busy && (
        <div className="backdrop center">
          <div className="busy"><div className="spin" />{busy}</div>
        </div>
      )}

      {sheet && sheetBill && (
        <BillSheet
          key={sheetBill.id}
          bill={sheetBill}
          isNew={sheet.isNew}
          suppliers={suppliers}
          onClose={() => setSheet(null)}
          onSave={(patch) => {
            setSheet(null);
            if (Object.keys(patch).length) patchBill(sheetBill.id, patch);
          }}
          onDelete={() => deleteBill(sheetBill.id)}
          onAddSupplier={addSupplier}
        />
      )}

      {toast && (
        <div className="toast">
          <span>{toast.msg}</span>
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
            >
              Undo
            </button>
          )}
        </div>
      )}
    </>
  );
}
