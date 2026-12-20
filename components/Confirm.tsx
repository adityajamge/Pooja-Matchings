"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/**
 * One confirmation box for the whole app (replaces the browser's confirm()).
 *
 *   const confirm = useConfirm();
 *   if (await confirm({ title: "Delete this bill?", message: "...", confirmLabel: "Delete", danger: true })) { ... }
 *
 * The phone's Back button closes it (counts as "Cancel"), like the other dialogs in the app.
 */
export type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Red confirm button, for things that cannot be undone. */
  danger?: boolean;
};

type Ask = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Ask | null>(null);

export function useConfirm(): Ask {
  const ask = useContext(ConfirmContext);
  if (!ask) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ask;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  /** Closes the box and gives the answer. Safe to call twice (a double tap answers once). */
  const finish = useCallback((ok: boolean) => {
    const resolve = resolver.current;
    if (!resolve) return;
    resolver.current = null;
    resolve(ok);
    setOptions(null);
    // Remove the history entry that was added for this box. The popstate handler below ignores it.
    if (window.history.state?.pmConfirm) window.history.back();
  }, []);

  const ask = useCallback<Ask>((opts) => {
    resolver.current?.(false); // a second box replaces the first one
    return new Promise<boolean>((resolve) => {
      if (!window.history.state?.pmConfirm) window.history.pushState({ pmConfirm: true }, "");
      resolver.current = resolve;
      setOptions(opts);
    });
  }, []);

  // Phone Back button while the box is open = Cancel.
  useEffect(() => {
    const onPop = () => {
      if (resolver.current && !window.history.state?.pmConfirm) {
        const resolve = resolver.current;
        resolver.current = null;
        resolve(false);
        setOptions(null);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    if (!options) return;
    cancelRef.current?.focus(); // the safe choice is the default one
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, finish]);

  return (
    <ConfirmContext.Provider value={ask}>
      {children}
      {options && (
        <div className="backdrop confirm-backdrop" onClick={() => finish(false)}>
          <div
            className="modal confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby={options.message ? "confirm-message" : undefined}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="confirm-title">{options.title}</h3>
            {options.message && <p id="confirm-message">{options.message}</p>}
            <div className="confirm-actions">
              <button ref={cancelRef} type="button" className="btn ghost" onClick={() => finish(false)}>
                {options.cancelLabel ?? "Cancel"}
              </button>
              <button type="button" className={"btn" + (options.danger ? " bad" : "")} onClick={() => finish(true)}>
                {options.confirmLabel ?? "Yes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
