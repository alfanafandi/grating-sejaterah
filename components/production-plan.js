"use client";

import { useState, useTransition } from "react";
import { saveProductionPlanAction } from "@/lib/admin-actions";
import { longDate } from "@/lib/format";
import { AdminOrderControls } from "./admin-order-controls";

function Specifications({ entry }) {
  return <section>
    <h3>Spesifikasi pesanan</h3>
    <ul className="order-summary-items">
      {entry.items.map(item => <li key={item.id}>
        <div className="preserve">
          <strong>{item.product_name_snapshot}</strong>
          <small>{item.spec_snapshot || "Spesifikasi tidak tercatat."}</small>
          {item.item_notes && <small>Catatan produk: {item.item_notes}</small>}
        </div>
        <span className="order-summary-qty">{item.quantity} {item.unit_snapshot}</span>
      </li>)}
    </ul>
    {entry.custom_notes && <p className="preserve">Catatan pelanggan: {entry.custom_notes}</p>}
  </section>;
}

export function ProductionSummary({ entry }) {
  return <div className="production-plan">
    <Specifications entry={entry} />
    {entry.production_start_date && <section>
      <h3>Rencana produksi</h3>
      <dl className="info-list">
        <div><dt>Rencana mulai</dt><dd>{longDate(entry.production_start_date)}</dd></div>
        <div><dt>Estimasi selesai</dt><dd>{longDate(entry.production_due_date)}</dd></div>
        {entry.production_notes && <div><dt>Catatan internal</dt><dd className="preserve">{entry.production_notes}</dd></div>}
      </dl>
    </section>}
  </div>;
}

export function ProductionPlan({ entry }) {
  const saved = {
    startDate: entry.production_start_date || "",
    dueDate: entry.production_due_date || "",
    notes: entry.production_notes || "",
  };
  const [plan, setPlan] = useState(saved);
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState(null);
  const dirty = Object.keys(saved).some(key => saved[key] !== plan[key]);
  function change(event) {
    setPlan({ ...plan, [event.target.name]: event.target.value });
    setFeedback(null);
  }
  function submit(event) {
    event.preventDefault();
    if (pending || !dirty) return;
    startTransition(async () => {
      const data = { ...plan, notes: plan.notes.trim() };
      const result = await saveProductionPlanAction(entry.id, data);
      if (!result.error) setPlan(data);
      setFeedback(result);
    });
  }
  return <div className="focused-step-grid">
    <div className="production-plan">
      <Specifications entry={entry} />
      <form className="form-panel" onSubmit={submit}>
        <h3>Rencana produksi</h3>
        <div className="field-grid">
          <label>Rencana mulai produksi
            <input type="date" name="startDate" value={plan.startDate} onChange={change} disabled={pending} required />
          </label>
          <label>Estimasi selesai
            <input type="date" name="dueDate" min={plan.startDate || undefined} value={plan.dueDate} onChange={change} disabled={pending} required />
          </label>
        </div>
        <label>Catatan pengerjaan internal (opsional)
          <textarea name="notes" rows={3} maxLength={1000} value={plan.notes} onChange={change} disabled={pending}
            placeholder="Contoh: Siapkan bahan galvanis sebelum pemotongan." />
        </label>
        {feedback?.error && <p role="alert" className="form-error">{feedback.error}</p>}
        {feedback?.message && <p role="status" className="notice">{feedback.message}</p>}
        <div className="production-buttons">
          <button className="button secondary" disabled={pending || !dirty}>{pending ? "Menyimpan..." : "Simpan rencana"}</button>
          {dirty && <button type="button" className="text-link" disabled={pending} onClick={() => { setPlan(saved); setFeedback(null); }}>Urungkan perubahan</button>}
        </div>
      </form>
    </div>
    <div className="focused-step-actions">
      <h3>Mulai pengerjaan</h3>
      {dirty && <p className="form-note">Simpan atau urungkan perubahan rencana sebelum memulai produksi.</p>}
      <AdminOrderControls inquiryId={entry.id} currentStatus={entry.status} planPending={dirty || pending} />
    </div>
  </div>;
}
