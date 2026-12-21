"use client";

import { useState, useTransition } from "react";
import { saveOrderPricingAction } from "@/lib/admin-actions";
import { QuantityStepper } from "@/components/quantity-stepper";
import { money } from "@/lib/format";
import { calculateOrderTotals, TERMINAL_STATUSES } from "@/lib/order-status";

export function AdminOrderPricing({ entry }) {
  const [pending, startTransition] = useTransition();
  const [items, setItems] = useState(() =>
    entry.items.map((item) => ({
      id: item.id,
      name: item.product_name_snapshot,
      spec: item.spec_snapshot,
      unit: item.unit_snapshot,
      quantity: item.quantity,
      unitPrice: item.unit_price_snapshot !== null && item.unit_price_snapshot !== undefined ? String(Number(item.unit_price_snapshot)) : "",
    })),
  );
  const [additionalFee, setAdditionalFee] = useState(String(Number(entry.additional_fee || 0)));
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState(null);

  const isTerminal = Object.hasOwn(TERMINAL_STATUSES, entry.status);
  const paidAlready = ["DP_TERVERIFIKASI", "MENUNGGU_PELUNASAN", "LUNAS"].includes(entry.payment_status);

  const preview = calculateOrderTotals(
    items.map((item) => ({ quantity: Number(item.quantity || 0), unitPrice: Number(item.unitPrice || 0) })),
    Number(additionalFee || 0),
  );

  function updateItem(index, field, value) {
    setItems((prev) => prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (pending || isTerminal) return;
    setFeedback(null);
    if (paidAlready && !note.trim()) {
      setFeedback({ error: "Perubahan harga setelah pembayaran DP wajib disertai catatan alasan." });
      return;
    }
    startTransition(async () => {
      const result = await saveOrderPricingAction(entry.id, {
        items: items.map((item) => ({
          id: item.id,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice || 0),
        })),
        additionalFee: Number(additionalFee || 0),
        note: note.trim(),
      });
      if (result?.error) {
        setFeedback({ error: result.error });
        return;
      }
      setNote("");
      setFeedback({ message: result.message });
    });
  }

  return <form className="form-panel" onSubmit={handleSubmit}>
    {paidAlready && !isTerminal && (
      <p className="notice">Pembayaran DP sudah terverifikasi. Perubahan harga wajib disertai catatan alasan agar tercatat di riwayat.</p>
    )}
    <div className="pricing-items-editor">
      {items.map((item, index) => (
        <div key={item.id} className="pricing-item-row">
          <div className="pricing-item-info">
            <strong>{item.name}</strong>
            {item.spec && <small>{item.spec}</small>}
          </div>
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
            Harga satuan (Rp)
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              required
              disabled={isTerminal || pending}
              placeholder="0"
              value={item.unitPrice}
              onChange={(event) => updateItem(index, "unitPrice", event.target.value.replace(/\D/g, ""))}
            />
          </label>
          <div className="pricing-item-subtotal">
            <span>Subtotal</span>
            <strong>{money(Number(item.quantity || 0) * Number(item.unitPrice || 0))}</strong>
          </div>
        </div>
      ))}
    </div>

    <div className="field-grid">
      <label>
        Biaya tambahan (Rp)
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          disabled={isTerminal || pending}
          placeholder="0"
          value={additionalFee}
          onChange={(event) => setAdditionalFee(event.target.value.replace(/\D/g, ""))}
        />
      </label>
      <label>
        {paidAlready ? "Catatan alasan perubahan harga (wajib)" : "Catatan harga (opsional)"}
        <input
          type="text"
          maxLength={500}
          required={paidAlready}
          disabled={isTerminal || pending}
          placeholder={paidAlready ? "Jelaskan alasan penyesuaian harga..." : "Mis. termasuk ongkir / finishing khusus"}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
    </div>

    <dl className="info-list pricing-preview-list">
      <div><dt>Subtotal produk</dt><dd>{money(preview.subtotal)}</dd></div>
      <div><dt>Biaya tambahan</dt><dd>{money(preview.additionalFee)}</dd></div>
      <div><dt>Total harga</dt><dd><strong>{money(preview.total)}</strong></dd></div>
      <div><dt>DP (20%)</dt><dd><strong>{money(preview.dp)}</strong></dd></div>
      <div><dt>Sisa pembayaran</dt><dd><strong>{money(preview.remaining)}</strong></dd></div>
    </dl>

    {feedback?.error && <p className="form-error" role="alert">{feedback.error}</p>}
    {feedback?.message && <p className="notice" role="status">{feedback.message}</p>}

    {!isTerminal && (
      <button type="submit" className="button primary" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan Harga Pesanan"}
      </button>
    )}
  </form>;
}
