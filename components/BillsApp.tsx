"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Bill, BillPatch } from "@/lib/types";
import { inr, localToday, sortSuppliers } from "@/lib/format";
import { EMPTY_FILTER, type BillFilter } from "@/lib/filter";
import { compressImage, uploadImage } from "@/lib/client-upload";
import BillDetail from "./BillDetail";
import NewBill from "./NewBill";
import Button from "./Button";
import { useConfirm } from "./Confirm";
import Home from "./screens/Home";
import AllBills from "./screens/AllBills";
import Suppliers from "./screens/Suppliers";
import { BillsIcon, CameraIcon, HomeIcon, ImageIcon, LogoutIcon, StoreIcon } from "./icons";

type Tab = "home" | "suppliers" | "bills";
type Draft = { items: { file: File; url: string }[]; index: number };
type Toast = { msg: string; undo?: () => unknown };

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
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>("home");
  const [bills, setBills] = useState<Bill[] | null>(null);
  const [suppliers, setSuppliers] = useState<string[]>([]);
  const [filter, setFilter] = useState<BillFilter>(EMPTY_FILTER);
  const [detail, setDetail] = useState<{ id: string } | null>(null);
  // Photos that were taken but not saved yet. They stay on this device until Save is pressed.
  const [draft, setDraftState] = useState<Draft | null>(null);
  const draftRef = useRef<Draft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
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
        setSuppliers(sortSuppliers(s.suppliers));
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
  /*
   * Browser history, so the phone's Back button works like in a native app:
   *   Home (first entry)  ->  Suppliers / All Bills (one entry)  ->  bill screen or new-bill photo (on top)
   * Back closes the top layer first, then returns to Home, and only then leaves the app.
   * Each entry carries a flag in history.state: pmTab, pmDetail (or pmDialog for the supplier dialog).
   */
  useEffect(() => {
    // After a reload the browser keeps our old flags on this entry while the screen starts at Home: reset them.
    const s0 = window.history.state;
    if (s0?.pmTab || s0?.pmDetail || s0?.pmDialog || s0?.pmConfirm) window.history.replaceState({}, "");

    const onPop = () => {
      const s = window.history.state;
      if (!s?.pmDetail) {
        setDetail(null);
        const d = draftRef.current; // Back on an unsaved photo throws it away
        if (d) {
          d.items.slice(d.index).forEach((i) => URL.revokeObjectURL(i.url));
          draftRef.current = null;
          setDraftState(null);
        }
      }
      if (!s?.pmDetail && !s?.pmDialog) setTab(s?.pmTab ?? "home");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  function showTab(t: Tab) {
    if (t === tab) return;
    const onTabEntry = Boolean(window.history.state?.pmTab);
    if (t === "home") {
      if (onTabEntry) window.history.back(); // the popstate handler switches to Home
      else setTab("home");
    } else {
      // Home -> Suppliers adds an entry; Suppliers -> All Bills just replaces it, so one Back always reaches Home.
      if (onTabEntry) window.history.replaceState({ pmTab: t }, "");
      else window.history.pushState({ pmTab: t }, "");
      setTab(t);
    }
  }

  function openDetail(id: string) {
    window.history.pushState({ pmDetail: true }, "");
    setDetail({ id });
  }
  function closeDetail() {
    if (window.history.state?.pmDetail) window.history.back();
    else setDetail(null);
  }

  /* ---------- bills ---------- */
  const replaceBill = (b: Bill) => setBills((cur) => cur && cur.map((x) => (x.id === b.id ? b : x)));
  const sortNames = sortSuppliers;

  /** Saves a change. Resolves to true if the server accepted it (otherwise the screen is put back). */
  async function patchBill(id: string, patch: BillPatch): Promise<boolean> {
    const before = bills?.find((b) => b.id === id);
    if (!before) return false;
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
      return true;
    } catch (e) {
      replaceBill(before);
      setToast({ msg: "Not saved: " + (e as Error).message });
      return false;
    }
  }

  /** "Supplier, Bill 123, ₹5,000" for confirmation boxes (whatever is known about the bill). */
  const describe = (b: Bill) =>
    [b.supplier, b.invoiceNo && `Bill ${b.invoiceNo}`, b.amount !== null && inr(b.amount)].filter(Boolean).join(", ");

  async function toggleStatus(b: Bill) {
    const next = b.status === "paid" ? "unpaid" : "paid";
    const what = describe(b);
    const yes = await confirm({
      title: next === "paid" ? "Mark as paid?" : "Mark as unpaid?",
      message: what || undefined,
      confirmLabel: next === "paid" ? "Mark as paid" : "Mark as unpaid",
    });
    if (!yes) return;
    const ok = await patchBill(b.id, next === "paid" ? { status: "paid", paidOn: localToday() } : { status: "unpaid" });
    if (!ok) return; // patchBill already showed the error
    setToast({
      msg: next === "paid" ? "Marked as paid" : "Marked as unpaid",
      undo: () => patchBill(b.id, b.status === "paid" ? { status: "paid", paidOn: b.paidOn ?? localToday() } : { status: "unpaid" }),
    });
  }

  /* ---------- adding bills: photo -> details -> Save (nothing is uploaded before Save) ---------- */
  function setDraft(d: Draft | null) {
    draftRef.current = d;
    setDraftState(d);
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // allow choosing the same photo again
    if (!files.length) return;
    window.history.pushState({ pmDetail: true }, "");
    setDraft({ items: files.map((file) => ({ file, url: URL.createObjectURL(file) })), index: 0 });
  }

  /** Done with the photo on screen (saved or skipped): show the next one, or leave. */
  function nextDraft() {
    const d = draftRef.current;
    if (!d) return;
    URL.revokeObjectURL(d.items[d.index].url);
    if (d.index + 1 < d.items.length) setDraft({ ...d, index: d.index + 1 });
    else leaveDraft();
  }

  function cancelDraft() {
    const d = draftRef.current;
    if (!d) return;
    d.items.slice(d.index).forEach((i) => URL.revokeObjectURL(i.url));
    leaveDraft();
  }

  function leaveDraft() {
    setDraft(null);
    if (window.history.state?.pmDetail) window.history.back();
  }

  async function saveDraft(patch: BillPatch) {
    const d = draftRef.current;
    if (!d) return;
    setSavingDraft(true);
    try {
      const imageId = await uploadImage(await compressImage(d.items[d.index].file));
      const { bill } = await api<{ bill: Bill }>("/api/bills", json("POST", { imageId, billDate: localToday(), ...patch }));
      setBills((cur) => [bill, ...(cur ?? [])].sort((x, y) => y.billDate.localeCompare(x.billDate) || y.createdAt.localeCompare(x.createdAt)));
      if (bill.supplier) {
        const name = bill.supplier;
        setSuppliers((cur) => (cur.includes(name) ? cur : sortNames([...cur, name])));
      }
      setToast({ msg: "Bill saved" });
      nextDraft();
    } catch (e) {
      // The form stays open with everything typed, so they can just press Save again.
      setToast({ msg: "Not saved: " + (e as Error).message });
    } finally {
      setSavingDraft(false);
    }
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

  async function confirmDelete(b: Bill) {
    const what = describe(b);
    const yes = await confirm({
      title: "Delete this bill?",
      message: `${what ? what + ". " : ""}The bill and its photo will be deleted. This cannot be undone.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (yes) await deleteBill(b.id);
  }

  /* ---------- suppliers ---------- */
  async function addSupplier(name: string): Promise<string | null> {
    const clean = name.trim();
    if (!clean) return null;
    try {
      // The server returns the saved spelling (an existing supplier if only the capitals differ).
      const { name: saved } = await api<{ name: string }>("/api/suppliers", json("POST", { name: clean }));
      setSuppliers((cur) => (cur.includes(saved) ? cur : sortNames([...cur, saved])));
      return saved;
    } catch (e) {
      setToast({ msg: (e as Error).message });
      return null;
    }
  }

  // Re-read the supplier list from the database (other phones may have added suppliers).
  const refreshSuppliers = useCallback(async () => {
    try {
      const { suppliers: fresh } = await api<{ suppliers: string[] }>("/api/suppliers");
      setSuppliers(sortSuppliers(fresh));
    } catch {
      // keep the list we already have
    }
  }, []);

  async function renameSupplier(name: string, newName: string): Promise<boolean> {
    try {
      // The server formats the name (Title Case), so use the name it sends back.
      const { name: saved } = await api<{ name: string }>("/api/suppliers", json("PATCH", { name, newName }));
      setSuppliers((cur) => sortNames(cur.map((s) => (s === name ? saved : s))));
      setBills((cur) => cur && cur.map((b) => (b.supplier === name ? { ...b, supplier: saved } : b)));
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
    showTab("bills");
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
        <Button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
          <LogoutIcon size={20} />
        </Button>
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
          <button className="add-main" onClick={() => cameraRef.current?.click()}>
            <CameraIcon size={24} />
            Add Bill
          </button>
          <button className="add-gal" onClick={() => galleryRef.current?.click()} aria-label="Add bills from gallery" title="Add from gallery">
            <ImageIcon size={26} />
          </button>
        </div>
      )}
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      <input ref={galleryRef} type="file" accept="image/*" multiple hidden onChange={onPick} />

      <nav className="nav" aria-label="Main">
        <button className={tab === "home" ? "on" : ""} onClick={() => showTab("home")}>
          <HomeIcon size={24} />Home
        </button>
        <button className={tab === "suppliers" ? "on" : ""} onClick={() => showTab("suppliers")}>
          <StoreIcon size={24} />Suppliers
        </button>
        <button className={tab === "bills" ? "on" : ""} onClick={() => goBills({})}>
          <BillsIcon size={24} />All Bills
        </button>
      </nav>

      {detail && detailBill && (
        <BillDetail
          key={detailBill.id}
          bill={detailBill}
          suppliers={suppliers}
          onBack={closeDetail}
          onToggle={() => toggleStatus(detailBill)}
          onAddSupplier={addSupplier}
          onRefreshSuppliers={refreshSuppliers}
          onSave={(patch) => patchBill(detailBill.id, patch)}
          onDelete={() => confirmDelete(detailBill)}
        />
      )}

      {draft && (
        <NewBill
          key={draft.index}
          photoUrl={draft.items[draft.index].url}
          position={draft.index + 1}
          total={draft.items.length}
          suppliers={suppliers}
          onAddSupplier={addSupplier}
          onRefreshSuppliers={refreshSuppliers}
          saving={savingDraft}
          onSave={saveDraft}
          onSkip={nextDraft}
          onBack={cancelDraft}
        />
      )}

      {toast && (
        <div className="toast">
          <span>{toast.msg}</span>
          {toast.undo && (
            <Button
              onClick={async () => {
                await toast.undo?.();
                setToast(null);
              }}
            >
              Undo
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
