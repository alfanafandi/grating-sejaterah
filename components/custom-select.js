"use client";

import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export function CustomSelect({
  label,
  name,
  value,
  defaultValue = "",
  options,
  onChange,
  disabled = false,
  hideLabel = false,
  className = "",
}) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(String(defaultValue ?? ""));
  const currentValue = isControlled ? String(value ?? "") : internalValue;
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const listId = useId();
  const labelId = useId();

  const normalizedOptions = options.map(([optValue, optLabel]) => [String(optValue), optLabel]);
  const selected = normalizedOptions.find(([optValue]) => optValue === currentValue) || normalizedOptions[0];

  useEffect(() => {
    if (!isControlled) setInternalValue(String(defaultValue ?? ""));
  }, [defaultValue, isControlled]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  function selectOption(nextValue) {
    if (!isControlled) setInternalValue(nextValue);
    onChange?.(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (disabled) return;
    const index = normalizedOptions.findIndex(([optValue]) => optValue === currentValue);
    if (event.key === "Escape") {
      setOpen(false);
      triggerRef.current?.focus();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
      else {
        const next = normalizedOptions[(index + 1) % normalizedOptions.length][0];
        if (!isControlled) setInternalValue(next);
        onChange?.(next);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) setOpen(true);
      else {
        const prev = normalizedOptions[(index - 1 + normalizedOptions.length) % normalizedOptions.length][0];
        if (!isControlled) setInternalValue(prev);
        onChange?.(prev);
      }
    }
  }

  return <div className={"filter-select" + (hideLabel ? "" : " has-label") + (open ? " is-open" : "") + (disabled ? " is-disabled" : "") + (className ? " " + className : "")} ref={rootRef} onKeyDown={handleKeyDown}>
    {label && <span id={labelId} className={hideLabel ? "sr-only" : "filter-select-label"}>{label}</span>}
    {name && <input type="hidden" name={name} value={currentValue} />}
    <button
      ref={triggerRef}
      type="button"
      className="filter-select-trigger"
      aria-labelledby={label ? `${labelId} ${listId}-value` : `${listId}-value`}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={listId}
      disabled={disabled}
      onClick={() => setOpen((prev) => !prev)}
    >
      <span id={`${listId}-value`} className="filter-select-value">{selected?.[1]}</span>
      <ChevronDown size={17} aria-hidden="true" className="filter-select-chevron" />
    </button>
    {open && <ul id={listId} role="listbox" aria-labelledby={label ? labelId : undefined} className="filter-select-menu">
      {normalizedOptions.map(([optValue, optLabel]) => {
        const active = optValue === currentValue;
        return <li
          key={optValue || "all"}
          role="option"
          aria-selected={active}
          className={"filter-select-option" + (active ? " is-selected" : "")}
          onClick={() => selectOption(optValue)}
        >
          <span>{optLabel}</span>
          {active && <Check size={16} aria-hidden="true" />}
        </li>;
      })}
    </ul>}
  </div>;
}
