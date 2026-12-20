"use client";

import { useRef, useState } from "react";

/** A small circular progress ring (the arc spins). Takes its colour from the surrounding text. */
export function Spinner({ className = "" }: { className?: string }) {
  return <span className={"spinner " + className} aria-hidden="true" />;
}

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  /**
   * Return a promise for anything that talks to the server. While it is pending the button shows a
   * spinner, is disabled, and a second tap is ignored, so a slow connection can never send a request twice.
   */
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => unknown;
  /** Show the spinner from outside (for example while a form is submitting). */
  loading?: boolean;
};

/** Every button that sends a request to the server uses this one. It looks after the busy state itself. */
export default function Button({ onClick, loading = false, disabled, className = "", children, type = "button", ...rest }: Props) {
  const [pending, setPending] = useState(false);
  const locked = useRef(false); // set synchronously, so even two taps in the same instant send one request
  const busy = loading || pending;

  async function handleClick(e: React.MouseEvent<HTMLButtonElement>) {
    if (locked.current || busy || !onClick) return;
    const result = onClick(e);
    if (!result || typeof (result as Promise<unknown>).then !== "function") return; // nothing to wait for
    locked.current = true;
    setPending(true);
    try {
      await result;
    } catch (err) {
      console.error(err); // the action itself shows its own error message
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return (
    <button
      {...rest}
      type={type}
      className={className + (busy ? " is-loading" : "")}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={onClick ? handleClick : undefined}
    >
      <span className="btn-content">{children}</span>
      {busy && <Spinner />}
    </button>
  );
}
