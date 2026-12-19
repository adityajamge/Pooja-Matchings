"use client";

import { useState } from "react";

export default function LoginPage() {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (res.ok) {
        // Full page load on purpose, so the new cookie is used straight away.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.href = "/";
        return;
      }
      setError(res.status === 401 ? "Wrong PIN, try again." : "Something went wrong. Try again.");
    } catch {
      setError("No internet connection.");
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="logo" src="/logo.png" alt="Pooja Matchings" width={96} height={96} />
        <h1>Pooja Matchings</h1>
        <p className="muted">Enter your PIN to open the bills.</p>
        <input
          type="password"
          autoComplete="current-password"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="PIN"
          aria-label="PIN"
        />
        {error && <div className="err">{error}</div>}
        <button className="primary" disabled={busy || !pin}>{busy ? "Checking…" : "Open"}</button>
      </form>
    </main>
  );
}
