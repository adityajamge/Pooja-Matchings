"use client";

import { useId, useRef, useState } from "react";
import { sortSuppliers } from "@/lib/format";
import { formatSupplierName } from "@/lib/names";
import { Spinner } from "./Button";
import { CheckIcon, ChevronDownIcon, PlusIcon } from "./icons";

type Option = { kind: "supplier" | "create" | "clear"; name: string };

type Props = {
  suppliers: string[];
  value: string;
  onChange: (name: string) => void;
  /** Saves a brand-new supplier and returns its saved name (or null if it failed). Leave out to only pick existing ones (a filter). */
  onCreate?: (name: string) => Promise<string | null>;
  placeholder?: string;
  /** Text of the option that empties the field. */
  clearLabel?: string;
  /** Filter mode: that option is always the first in the list (like "All suppliers"). */
  clearFirst?: boolean;
  ariaLabel?: string;
};

/** One field that is both a search box and a dropdown list of suppliers, A to Z. */
export default function SupplierSelect({
  suppliers,
  value,
  onChange,
  onCreate,
  placeholder = "Search or choose a supplier",
  clearLabel = "No supplier",
  clearFirst = false,
  ariaLabel = "Supplier",
}: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [creating, setCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const creatingRef = useRef(false); // set instantly, so a double tap on "Add" saves the supplier once
  const listId = useId();

  const q = query.trim();
  const lower = q.toLowerCase();
  const sorted = sortSuppliers(suppliers);
  const matches = q ? sorted.filter((s) => s.toLowerCase().includes(lower)) : sorted;
  const formatted = formatSupplierName(q);
  const exact = sorted.some((s) => s.toLowerCase() === formatted.toLowerCase());

  const clear = [{ kind: "clear" as const, name: "" }];
  const options: Option[] = [
    ...(clearFirst && !q ? clear : []),
    ...matches.map((name) => ({ kind: "supplier" as const, name })),
    ...(onCreate && q && !exact ? [{ kind: "create" as const, name: formatted }] : []),
    ...(!clearFirst && value && !q ? clear : []),
  ];
  const activeIndex = Math.min(active, options.length - 1);

  function close() {
    setOpen(false);
    setQuery("");
  }

  async function choose(o: Option) {
    if (o.kind === "clear") onChange("");
    else if (o.kind === "supplier") onChange(o.name);
    else if (onCreate) {
      if (creatingRef.current) return;
      creatingRef.current = true;
      setCreating(true);
      const saved = await onCreate(o.name);
      creatingRef.current = false;
      setCreating(false);
      if (!saved) return; // the app shows the error; keep the list open so they can retry
      onChange(saved);
    }
    close();
    inputRef.current?.blur();
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive(Math.min(activeIndex + 1, options.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive(Math.max(activeIndex - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault(); // never submit the bill form from here
      if (open && options[activeIndex]) choose(options[activeIndex]);
    } else if (e.key === "Escape") {
      close();
      inputRef.current?.blur();
    }
  }

  return (
    <div className={"combo" + (clearFirst && value ? " filled" : "")}>
      <div className="combo-field">
        <input
          ref={inputRef}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          value={open ? query : value}
          placeholder={open && value ? value : placeholder}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          aria-label={ariaLabel}
          disabled={creating}
        />
        {creating && <Spinner className="combo-spin" />}
        <button
          type="button"
          className="combo-chev"
          hidden={creating}
          tabIndex={-1}
          aria-label={open ? "Close supplier list" : "Open supplier list"}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => (open ? (close(), inputRef.current?.blur()) : inputRef.current?.focus())}
        >
          <ChevronDownIcon size={20} className={open ? "flip" : ""} />
        </button>
      </div>

      {open && (
        <ul id={listId} role="listbox" className="combo-list" onMouseDown={(e) => e.preventDefault()}>
          {options.length === 0 && (
            <li className="combo-empty">{onCreate ? "No suppliers yet. Type a name to add one." : "No supplier matches."}</li>
          )}
          {options.map((o, i) => (
            <li
              key={o.kind + o.name}
              role="option"
              aria-selected={o.kind === "supplier" && o.name === value}
              className={"combo-opt" + (i === activeIndex ? " active" : "") + (o.kind === "clear" && !clearFirst ? " muted-opt" : "")}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o)}
            >
              {o.kind === "create" && <PlusIcon size={18} />}
              <span className="combo-text">
                {o.kind === "create" ? `Add "${o.name}"` : o.kind === "clear" ? clearLabel : o.name}
              </span>
              {((o.kind === "supplier" && o.name === value) || (o.kind === "clear" && clearFirst && !value)) && <CheckIcon size={18} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
