"use client";

import { useState, useTransition } from "react";
import { saveOrderPricingAction } from "@/lib/admin-actions";
import { QuantityStepper } from "@/components/quantity-stepper";
import { cents, dimensionCents, itemLineCents, amountHint } from "@/lib/amount";
import { money } from "@/lib/format";
import { calculateOrderTotals, TERMINAL_STATUSES } from "@/lib/order-status";

function toMetersValue(raw, dimUnit) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  if (dimUnit !== "cm") return trimmed;
  const normalized = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(normalized) || normalized <= 0) return "invalid";
  return String(Number((normalized / 100).toFixed(2)));
}

function convertDimensionInput(raw, fromUnit, toUnit) {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed || fromUnit === toUnit) return trimmed;
  const normalized = Number(trimmed.replace(",", "."));
  if (!Number.isFinite(normalized) || normalized <= 0) return trimmed;
  const next = toUnit === "cm" ? normalized * 100 : normalized / 100;
  return String(Number(next.toFixed(2)));
}

export function AdminOrderPricing({ entry, onSaved }) {
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState(() =>
    entry.items.map((item) => ({
      id: item.id,
      name: item.product_name_snapshot,
      spec: item.spec_snapshot,
      unit: item.unit_snapshot,
      quantity: item.quantity,
      unitPrice: item.unit_price_snapshot !== null && item.unit_price_snapshot !== undefined ? String(Number(item.unit_price_snapshot)) : "",
      sizeMode: item.size_mode === "CUSTOM" ? "CUSTOM" : "STANDAR",
      customLength: item.custom_length !== null && item.custom_length !== undefined ? String(Number(item.custom_length)) : "",
      customWidth: item.custom_width !== null && item.custom_width !== undefined ? String(Number(item.custom_width)) : "",
      pricingMethod: item.pricing_method === "PER_M2" ? "PER_M2" : "SATUAN",
      dimUnit: "m",
    })),
  );
  const [additionalFee, setAdditionalFee] = useState(String(Number(entry.additional_fee || 0)));
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState(null);

  const isTerminal = Object.hasOwn(TERMINAL_STATUSES, entry.status);
  const normalizedItems = items.map((item) => ({
    ...item,
    unitPrice: item.unitPrice || "0",
    customLength: item.sizeMode === "CUSTOM" ? toMetersValue(item.customLength, item.dimUnit) : null,
    customWidth: item.sizeMode === "CUSTOM" ? toMetersValue(item.customWidth, item.dimUnit) : null,
  }));
  const preview = calculateOrderTotals(normalizedItems, additionalFee || "0");

  function updateItem(index, field, value) {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  }

  function handleOptionChange(index, optionValue) {
    setItems((prev) => prev.map((it, idx) => {
      if (idx !== index) return it;
      if (optionValue === "CUSTOM_PER_M2") return { ...it, sizeMode: "CUSTOM", pricingMethod: "PER_M2" };
      if (optionValue === "CUSTOM_SATUAN") return { ...it, sizeMode: "CUSTOM", pricingMethod: "SATUAN" };
      return { ...it, sizeMode: "STANDAR", pricingMethod: "SATUAN" };
    }));
  }

  function handleDimUnitChange(index, nextUnit) {
    setItems((prev) => prev.map((it, idx) => {
      if (idx !== index || it.dimUnit === nextUnit) return it;
      return {
        ...it,
        dimUnit: nextUnit,
        customLength: convertDimensionInput(it.customLength, it.dimUnit, nextUnit),
        customWidth: convertDimensionInput(it.customWidth, it.dimUnit, nextUnit),
      };
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (pending || isTerminal) return;
    setFeedback(null);
    if (!preview) {
      setFeedback({ error: "Nominal tidak valid atau melebihi batas. " + amountHint });
      return;
    }
    startTransition(async () => {
      const result = await saveOrderPricingAction(entry.id, {
        pricingRevision: entry.pricing_revision,
        items: normalizedItems.map((item) => ({
          id: item.id,
          quantity: Number(item.quantity),
          unitPrice: item.unitPrice,
          sizeMode: item.sizeMode,
          customLength: item.sizeMode === "CUSTOM" ? item.customLength : null,
          customWidth: item.sizeMode === "CUSTOM" ? item.customWidth : null,
          pricingMethod: item.sizeMode === "CUSTOM" ? item.pricingMethod : "SATUAN",
        })),
        additionalFee: additionalFee || "0",
        note: note.trim(),
      });
      if (result?.error) {
        setFeedback({ error: result.error });
        return;
      }
      setNote("");
      setFeedback({ message: result.message });
      onSaved?.();
    });
  }

  return <form className="form-panel" onSubmit={handleSubmit}>
    <p className="form-note">{amountHint} Harga dikunci setelah DP terverifikasi.</p>
    <div className="pricing-items-editor">
      {items.map((item, index) => {
        const norm = normalizedItems[index];
        const lineCents = itemLineCents(norm);
        const len = dimensionCents(norm.customLength);
        const wid = dimensionCents(norm.customWidth);
        const lenMeters = len ? len / 100 : null;
        const widMeters = wid ? wid / 100 : null;
        const areaPerUnit = len && wid ? (len * wid) / 10000 : null;
        const totalArea = areaPerUnit ? areaPerUnit * Number(item.quantity || 0) : null;
        const priceCents = cents(item.unitPrice);
        const sizeOption = item.sizeMode === "CUSTOM"
          ? (item.pricingMethod === "PER_M2" ? "CUSTOM_PER_M2" : "CUSTOM_SATUAN")
          : "STANDAR_SATUAN";

        return <div key={item.id} className="pricing-item-card">
          <div className="pricing-item-info">
            <strong>{item.name}</strong>
            {item.spec && <small>{item.spec}</small>}
          </div>

          <div className={item.sizeMode === "CUSTOM" ? "pricing-size-row pricing-size-row-custom" : "pricing-size-row"}>
            <label>
              Pilih Ukuran
              <select
                value={sizeOption}
                disabled={isTerminal || pending}
                onChange={(event) => handleOptionChange(index, event.target.value)}
              >
                <option value="STANDAR_SATUAN">Ukuran standar (harga per {item.unit})</option>
                <option value="CUSTOM_PER_M2">Custom ukuran (hitung per m²)</option>
                <option value="CUSTOM_SATUAN">Custom ukuran (harga per {item.unit})</option>
              </select>
            </label>

            {item.sizeMode === "CUSTOM" && (
              <>
                <label>
                  Satuan Ukuran
                  <select
                    value={item.dimUnit}
                    disabled={isTerminal || pending}
                    aria-label={`Satuan ukuran ${item.name}`}
                    onChange={(event) => handleDimUnitChange(index, event.target.value)}
                  >
                    <option value="m">Meter (m)</option>
                    <option value="cm">Sentimeter (cm)</option>
                  </select>
                </label>
                <label>
                  Panjang ({item.dimUnit === "cm" ? "cm" : "meter"})
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    disabled={isTerminal || pending}
                    placeholder={item.dimUnit === "cm" ? "Misal: 116" : "Misal: 2"}
                    value={item.customLength}
                    onChange={(event) => updateItem(index, "customLength", event.target.value)}
                  />
                </label>
                <label>
                  Lebar ({item.dimUnit === "cm" ? "cm" : "meter"})
                  <input
                    type="text"
                    inputMode="decimal"
                    required
                    disabled={isTerminal || pending}
                    placeholder={item.dimUnit === "cm" ? "Misal: 358" : "Misal: 1,5"}
                    value={item.customWidth}
                    onChange={(event) => updateItem(index, "customWidth", event.target.value)}
                  />
                </label>
              </>
            )}
          </div>

          <div className="pricing-item-row">
            <div className="pricing-qty-field">
              <span>Jumlah ({item.unit})</span>
              <QuantityStepper
                value={item.quantity}
                name={item.name}
                disabled={isTerminal || pending}
                className="qty-stepper-lg"
                onChange={(next) => updateItem(index, "quantity", String(next))}
              />
            </div>
            <label>
              {item.sizeMode === "CUSTOM" && item.pricingMethod === "PER_M2" ? "Harga per m² (Rp)" : "Harga satuan (Rp)"}
              <input
                type="text"
                inputMode="decimal"
                required
                disabled={isTerminal || pending}
                placeholder="0"
                value={item.unitPrice}
                onChange={(event) => updateItem(index, "unitPrice", event.target.value)}
              />
            </label>
            <div className="pricing-item-subtotal">
              <span>Subtotal</span>
              <strong>{lineCents === null ? "—" : money(lineCents / 100)}</strong>
            </div>
          </div>

          {item.sizeMode === "CUSTOM" && areaPerUnit !== null && (
            <p className="form-note pricing-area-note">
              {item.pricingMethod === "PER_M2" ? (
                <>
                  {lenMeters.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m × {widMeters.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m × {item.quantity} {item.unit} = <strong>{totalArea.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m²</strong>
                  {priceCents !== null && priceCents > 0 && lineCents !== null && (
                    <> × {money(priceCents / 100)} = <strong>{money(lineCents / 100)}</strong></>
                  )}
                </>
              ) : (
                <>
                  Ukuran custom: <strong>{lenMeters.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m × {widMeters.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m</strong> ({totalArea.toLocaleString("id-ID", { maximumFractionDigits: 2 })} m² total) · Dihitung per {item.unit}
                </>
              )}
            </p>
          )}
        </div>;
      })}
    </div>

    <div className="field-grid">
      <label>
        Biaya tambahan (Rp)
        <input
          type="text"
          inputMode="decimal"
          disabled={isTerminal || pending}
          placeholder="0"
          value={additionalFee}
          onChange={(event) => setAdditionalFee(event.target.value)}
        />
      </label>
      <label>
        Catatan harga (opsional)
        <input
          type="text"
          maxLength={500}
          disabled={isTerminal || pending}
          placeholder="Mis. termasuk ongkir / finishing khusus"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
    </div>

    {preview ? <dl className="info-list pricing-preview-list">
      <div><dt>Subtotal produk</dt><dd>{money(preview.subtotal)}</dd></div>
      <div><dt>Biaya tambahan</dt><dd>{money(preview.additionalFee)}</dd></div>
      <div><dt>Total harga</dt><dd><strong>{money(preview.total)}</strong></dd></div>
      <div><dt>DP (20%)</dt><dd><strong>{money(preview.dp)}</strong></dd></div>
      <div><dt>Sisa pembayaran</dt><dd><strong>{money(preview.remaining)}</strong></dd></div>
    </dl> : <p className="form-error" role="alert">Periksa format atau batas nominal.</p>}

    {feedback?.error && <p className="form-error" role="alert">{feedback.error}</p>}
    {feedback?.message && <p className="notice" role="status">{feedback.message}</p>}

    {!isTerminal && (
      <button type="submit" className="button primary" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan Harga Pesanan"}
      </button>
    )}
  </form>;
}
