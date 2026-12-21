"use client";

import { Minus, Plus } from "lucide-react";
import { useEffect, useState } from "react";

export function QuantityStepper({ value, onChange, name = "item", min = 1, max = 99999, disabled = false, className = "" }) {
  const numeric = Number.isFinite(Number(value)) ? Number(value) : min;
  const [draft, setDraft] = useState(String(value ?? min));

  useEffect(() => {
    setDraft(String(value ?? min));
  }, [value, min]);

  function step(delta) {
    if (disabled) return;
    const next = Math.max(min, Math.min(max, numeric + delta));
    setDraft(String(next));
    onChange(next);
  }

  return <div className={"qty-stepper" + (className ? " " + className : "") + (disabled ? " is-disabled" : "")} role="group" aria-label={"Jumlah " + name}>
    <button type="button" className="qty-btn" aria-label={"Kurangi jumlah " + name} disabled={disabled || numeric <= min} onClick={() => step(-1)}>
      <Minus size={15} aria-hidden="true" />
    </button>
    <input
      type="number"
      min={min}
      max={max}
      required
      disabled={disabled}
      value={draft}
      aria-label={"Jumlah " + name}
      onChange={(event) => {
        const input = event.target;
        setDraft(input.value);
        if (input.value !== "" && input.validity.valid) onChange(input.valueAsNumber);
      }}
      onBlur={() => setDraft(String(numeric))}
    />
    <button type="button" className="qty-btn" aria-label={"Tambah jumlah " + name} disabled={disabled || numeric >= max} onClick={() => step(1)}>
      <Plus size={15} aria-hidden="true" />
    </button>
  </div>;
}
