"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Bill, BillPatch } from "@/lib/types";
import { inr, localToday } from "@/lib/format";
import { EMPTY_FILTER, type BillFilter } from "@/lib/filter";
import { compressImage, uploadImage } from "@/lib/client-upload";
import BillDetail from "./BillDetail";
import Home from "./screens/Home";
import AllBills from "./screens/AllBills";
import Suppliers from "./screens/Suppliers";
import { BillsIcon, CameraIcon, HomeIcon, ImageIcon, LogoutIcon, StoreIcon } from "./icons";

type Tab = "home" | "suppliers" | "bills";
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

const json = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export default function BillsApp() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("home");
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [filter, setFilter] = useState<BillFilter>(EMPTY_FILTER);
  const [detail, setDetail] = useState<{ id: string; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  /* ---------- loading ---------- */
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
    const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  /* ---------- the phone's Back button closes the bill screen instead of leaving the app ---------- */
  useEffect(() => {
    const onPop = () => setDetail(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function openDetail(id: string, isNew = false) {
    window.history.pushState({ pmDetail: true }, "");
    setDetail({ id, isNew });
  }
  function closeDetail() {
    if (window.history.state?.pmDetail) window.history.back();
    else setDetail(null);
  }

  /* ---------- bills ---------- */
  const replaceBill = (b: Bill) => setBills((cur) => cur && cur.map((x) => (x.id === b.id ? b : x)));
  const sortNames = (names: string[]) => [...names].sort((a, c) => a.localeCompare(c));

  async function patchBill(id: string, patch: BillPatch) {
    const before = bills?.find((b) => b.id === id);
    if (!before) return;
    setBills(
      (cur) =>
        cur &&
        cur.map((b) =>
          b.id === id
            ? { ...b, ...patch, paidOn: patch.status ? (patch.status === "paid" ? (patch.paidOn ?? localToday()) : null) : b.paidOn }
            : b,
        ),
    );
    if (patch.supplier) {
      const name = patch.supplier;
      setSuppliers((cur) => (cur.includes(name) ? cur : sortNames([...cur, name])));
    }
    try {
      const { bill } = await api<{ bill: Bill }>(`/api/bills/${id}`, json("PATCH", patch));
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

  async function addFiles(files: File[], openAfter: boolean) {
    const created: Bill[] = [];
    try {
      for (let i = 0; i < files.length; i++) {
        setBusy(files.length > 1 ? `Saving photo ${i + 1} of ${files.length}` : "Saving photo");
        const imageId = await uploadImage(await compressImage(files[i]));
        const { bill } = await api<{ bill: Bill }>("/api/bills", json("POST", { imageId, billDate: localToday() }));
        created.push(bill);
        setBills((cur) => (cur ? [bill, ...cur] : [bill]));
      }
      if (openAfter && created[0]) openDetail(created[0].id, true);
      else if (created.length) setToast({ msg: `${created.length} bills saved as unpaid` });
    } catch (e) {
      setToast({ msg: `${created.length ? created.length + " saved, then " : ""}failed: ${(e as Error).message}` });
    } finally {
      setBusy("");
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>, openAfter: boolean) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow choosing the same photo again
    if (files.length) addFiles(files, openAfter);
  }

  async function deleteBill(id: string) {
    try {
      await api(`/api/bills/${id}`, { method: "DELETE" });
      setBills((cur) => cur && cur.filter((b) => b.id !== id));
      if (detail?.id === id) closeDetail();
      setToast({ msg: "Bill deleted" });
    } catch (e) {
      setToast({ msg: "Not deleted: " + (e as Error).message });
    }
  }

  function confirmDelete(b: Bill) {
    const what = [b.supplier, b.invoiceNo && `Bill ${b.invoiceNo}`, b.amount !== null && inr(b.amount)].filter(Boolean).join(", ");
    if (confirm(`Delete this bill${what ? ` (${what})` : ""} and its photo?\n\nThis cannot be undone.`)) deleteBill(b.id);
  }

  /* ---------- suppliers ---------- */
  async function addSupplier(name: string): Promise<boolean> {
    const clean = name.trim();
    if (!clean) return false;
    try {
      await api("/api/suppliers", json("POST", { name: clean }));
      setSuppliers((cur) => (cur.includes(clean) ? cur : sortNames([...cur, clean])));
      return true;
    } catch (e) {
      setToast({ msg: (e as Error).message });
      return false;
    }
  }

  async function renameSupplier(name: string, newName: string): Promise<boolean> {
    try {
      await api("/api/suppliers", json("PATCH", { name, newName }));
      setSuppliers((cur) => sortNames(cur.map((s) => (s === name ? newName : s))));
      setBills((cur) => cur && cur.map((b) => (b.supplier === name ? { ...b, supplier: newName } : b)));
      return true;
    } catch (e) {
      setToast({ msg: (e as Error).message });
      return false;
    }
  }

  async function removeSupplier(name: string): Promise<boolean> {
    try {
      await api("/api/suppliers", json("DELETE", { name }));
      setSuppliers((cur) => cur.filter((s) => s !== name));
      return true;
    } catch (e) {
      setToast({ msg: (e as Error).message });
      return false;
    }
  }

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
  }

  /* ---------- navigation helpers ---------- */
  const goBills = (f: Partial<BillFilter>) => {
    setFilter({ ...EMPTY_FILTER, ...f });
    setTab("bills");
  };

  const all = bills ?? [];
  const detailBill = detail && all.find((b) => b.id === detail.id);
  const titles: Record<Tab, string> = { home: "Pooja Matchings", suppliers: "Suppliers", bills: "All Bills" };

  return (
    <div className="app">
      <header className={"hero" + (tab === "home" ? " tall" : "")}>
        <div className="brand">
          {tab === "home" && (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="logo" src="/logo.png" alt="Pooja Matchings" width={46} height={46} />
          )}
          <div>
            <h1>{titles[tab]}</h1>
            {tab === "home" && <div className="sub">Supplier Bills</div>}
          </div>
        </div>
        <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
          <LogoutIcon size={20} />
        </button>
      </header>

      {loadError && (
        <div className="pad">
          <div className="notice">
            {loadError}{" "}
            <button
              className="link"
              onClick={() => {
                setLoadError("");
                setReloadKey((k) => k + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      )}

      {bills === null && !loadError && <div className="empty">Loading</div>}

      {bills !== null && tab === "home" && (
        <Home
          bills={all}
          onOpen={(id) => openDetail(id)}
          onToggle={toggleStatus}
          onDelete={confirmDelete}
          showUnpaid={() => goBills({ status: "unpaid" })}
          showNoAmount={() => goBills({ status: "noamount" })}
        />
      )}
      {bills !== null && tab === "bills" && (
        <AllBills
          bills={all}
          suppliers={suppliers}
          filter={filter}
          setFilter={setFilter}
          onOpen={(id) => openDetail(id)}
          onToggle={toggleStatus}
          onDelete={confirmDelete}
        />
      )}
      {bills !== null && tab === "suppliers" && (
        <Suppliers
          bills={all}
          suppliers={suppliers}
          onPick={(name) => goBills({ supplier: name })}
          onAdd={addSupplier}
          onRename={renameSupplier}
          onRemove={removeSupplier}
        />
      )}

      {tab !== "suppliers" && (
        <div className="addbar">
          <button className="add-main" onClick={() => cameraRef.current?.click()} disabled={!!busy}>
            <CameraIcon size={24} />
            Add Bill
          </button>
          <button className="add-gal" onClick={() => galleryRef.current?.click()} disabled={!!busy} aria-label="Add bills from gallery" title="Add from gallery">
            <ImageIcon size={26} />
          </button>
        </div>
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPick(e, true)} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={(e) => onPick(e, false)} />

      <nav className="nav" aria-label="Main">
        <button className={tab === "home" ? "on" : ""} onClick={() => setTab("home")}>
          <HomeIcon size={24} />Home
        </button>
        <button className={tab === "suppliers" ? "on" : ""} onClick={() => setTab("suppliers")}>
          <StoreIcon size={24} />Suppliers
        </button>
        <button className={tab === "bills" ? "on" : ""} onClick={() => goBills({})}>
          <BillsIcon size={24} />All Bills
        </button>
      </nav>

      {busy && (
        <div className="backdrop">
          <div className="busy"><div className="spin" />{busy}</div>
        </div>
      )}

      {detail && detailBill && (
        <BillDetail
          key={detailBill.id}
          bill={detailBill}
          isNew={detail.isNew}
          suppliers={suppliers}
          onBack={closeDetail}
          onToggle={() => toggleStatus(detailBill)}
          onAddSupplier={addSupplier}
          onSave={(patch) => {
            if (Object.keys(patch).length) patchBill(detailBill.id, patch);
            if (detail.isNew) closeDetail();
          }}
          onDelete={() => deleteBill(detailBill.id)}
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
    </div>
  );
}
