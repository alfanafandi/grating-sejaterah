"use client";

import { useState } from "react";
import { AlertTriangle, ArrowLeft, Check, Eye, Lock, Pencil, X } from "lucide-react";
import { itemLineCents } from "@/lib/amount";
import { dateTime, money } from "@/lib/format";
import { ORDER_STEPS, statusInfo, stepIndex } from "@/lib/order-status";
import { AdminForm } from "./admin-form";
import { settleRefund } from "@/lib/admin-actions";
import { AdminInvoiceMenu } from "./admin-invoice-menu";
import { AdminOrderControls } from "./admin-order-controls";
import { AdminOrderPricing } from "./admin-order-pricing";
import { ProductionPlan, ProductionSummary } from "./production-plan";

function passedStepKeys(status, history = []) {
  const currentIdx = stepIndex(status);
  if (currentIdx !== -1) {
    return new Set(ORDER_STEPS.slice(0, currentIdx).map((step) => step.key));
  }
  const passed = new Set();
  for (const item of history) {
    if (item.from_status && stepIndex(item.from_status) !== -1) passed.add(item.from_status);
    if (item.to_status && stepIndex(item.to_status) !== -1) passed.add(item.to_status);
  }
  return passed;
}

function stepAuditInfo(stepKey, history = []) {
  const transitionOut = [...history].reverse().find((item) => item.from_status === stepKey && item.to_status !== stepKey);
  const transitionIn = [...history].reverse().find((item) => item.to_status === stepKey);
  return transitionOut || transitionIn || null;
}

function CustomerAndItemsSummary({ entry }) {
  return <div className="step1-summary-grid">
    <div>
      <h3>Informasi pelanggan</h3>
      <dl className="info-list">
        <div><dt>Nama</dt><dd>{entry.customer_name}</dd></div>
        <div><dt>WhatsApp</dt><dd>{entry.customer_phone}</dd></div>
        <div><dt>Email</dt><dd>{entry.customer_email || "—"}</dd></div>
        <div><dt>Alamat</dt><dd className="preserve">{entry.shipping_address}</dd></div>
        {entry.custom_notes && <div><dt>Catatan</dt><dd className="preserve">{entry.custom_notes}</dd></div>}
      </dl>
    </div>
    <div>
      <h3>Daftar produk &amp; spesifikasi</h3>
      <ul className="order-summary-items">
        {entry.items.map((item) => <li key={item.id}>
          <div>
            <strong>{item.product_name_snapshot}</strong>
            {item.spec_snapshot && <small>{item.spec_snapshot}</small>}
            {item.item_notes && <small>Catatan: {item.item_notes}</small>}
          </div>
          <span className="order-summary-qty">{item.requested_quantity ?? item.quantity} {item.unit_snapshot}</span>
        </li>)}
      </ul>
    </div>
  </div>;
}

function SavedQuoteSummary({ entry }) {
  return <div className="saved-quote-wrap">
    <ul className="order-summary-items">
      {entry.items.map((item) => {
        const unitPrice = Number(item.unit_price_snapshot || 0);
        const computed = itemLineCents({
          quantity: item.quantity,
          unitPrice,
          sizeMode: item.size_mode,
          customLength: item.custom_length,
          customWidth: item.custom_width,
          pricingMethod: item.pricing_method,
        });
        const subtotal = computed !== null ? computed / 100 : unitPrice * Number(item.quantity || 0);
        const isCustom = item.size_mode === "CUSTOM" && Number(item.custom_length) > 0 && Number(item.custom_width) > 0;
        return <li key={item.id}>
          <div>
            <strong>{item.product_name_snapshot}</strong>
            <small>
              {item.quantity} {item.unit_snapshot} × {money(unitPrice)}
              {isCustom ? ` · Custom: ${Number(item.custom_length)} m × ${Number(item.custom_width)} m${item.pricing_method === "PER_M2" ? " (per m²)" : ""}` : ""}
            </small>
          </div>
          <span className="order-summary-qty">{money(subtotal)}</span>
        </li>;
      })}
    </ul>
    <dl className="info-list">
      <div><dt>Subtotal produk</dt><dd>{money(entry.subtotal_amount)}</dd></div>
      <div><dt>Biaya tambahan</dt><dd>{money(entry.additional_fee)}</dd></div>
      <div><dt>Total harga</dt><dd><strong>{money(entry.total_amount)}</strong></dd></div>
      <div><dt>DP (20%)</dt><dd><strong>{money(entry.dp_amount)}</strong></dd></div>
      <div><dt>Sisa pembayaran (80%)</dt><dd><strong>{money(entry.remaining_amount)}</strong></dd></div>
    </dl>
  </div>;
}

function StepReadOnlyDetail({ stepKey, entry, onBackToActive }) {
  const stepNumber = stepIndex(stepKey) + 1;
  const info = statusInfo(stepKey);
  const audit = stepAuditInfo(stepKey, entry.history);
  const finalPayment = (entry.payments || []).find((p) => p.payment_stage === "PELUNASAN");
  const qcNotes = (entry.history || []).filter((h) => h.from_status === "PROSES_PRODUKSI" && h.note);

  return <div className="panel focused-step-panel focused-step-readonly">
    <div className="focused-step-header">
      <div>
        <span className="step-state-badge is-done"><Lock size={13} aria-hidden="true" /> Tahap Selesai (Baca Saja)</span>
        <h2>Tahap {stepNumber} — {info.label}</h2>
        <p>{info.description}</p>
      </div>
      <button type="button" className="button secondary" onClick={onBackToActive}>
        <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Tahap Aktif
      </button>
    </div>

    {audit && (
      <dl className="info-list readonly-audit-list">
        <div><dt>Waktu dicatat</dt><dd>{dateTime(audit.created_at)}</dd></div>
        <div><dt>Admin</dt><dd>{audit.actor_name || "Sistem"}</dd></div>
        {audit.note && <div><dt>Catatan</dt><dd className="preserve">{audit.note}</dd></div>}
      </dl>
    )}

    {stepKey === "PERMINTAAN_MASUK" && (
      <div className="readonly-block">
        <CustomerAndItemsSummary entry={entry} />
      </div>
    )}

    {stepKey === "MENUNGGU_PEMBAYARAN_DP" && (
      <div className="readonly-block">
        <h3>Ringkasan penawaran</h3>
        <SavedQuoteSummary entry={entry} />
      </div>
    )}

    {stepKey === "PESANAN_DIKONFIRMASI" && <ProductionSummary entry={entry} />}

    {stepKey === "PROSES_PRODUKSI" && qcNotes.length > 0 && (
      <div className="readonly-block">
        <h3>Catatan produksi &amp; QC</h3>
        <ul className="readonly-notes-list">
          {qcNotes.map((item) => <li key={item.id}><strong>{dateTime(item.created_at)}:</strong> {item.note}</li>)}
        </ul>
      </div>
    )}

    {stepKey === "MENUNGGU_PELUNASAN" && (
      <div className="readonly-block">
        <h3>Verifikasi pelunasan</h3>
        {finalPayment ? (
          <dl className="info-list">
            <div><dt>Nominal pelunasan</dt><dd><strong>{money(finalPayment.amount)}</strong></dd></div>
            <div><dt>Diverifikasi oleh</dt><dd>{finalPayment.actor_name} · {dateTime(finalPayment.verified_at)}</dd></div>
            {finalPayment.note && <div><dt>Catatan</dt><dd>{finalPayment.note}</dd></div>}
          </dl>
        ) : <p className="form-note">Pelunasan telah dikonfirmasi.</p>}
      </div>
    )}
  </div>;
}

export function AdminOrderWorkspace({ entry }) {
  const [viewingStep, setViewingStep] = useState(null);
  const [editingPrice, setEditingPrice] = useState(false);

  const info = statusInfo(entry.status);
  const currentIdx = stepIndex(entry.status);
  const passed = passedStepKeys(entry.status, entry.history);
  const pricingSaved = Boolean(entry.pricing_saved_at) && Number(entry.total_amount) > 0;
  const latestEndEntry = info.isEndedNegative
    ? [...(entry.history || [])].reverse().find((item) => item.to_status === entry.status)
    : null;
  const qcNotes = (entry.history || []).filter((h) => h.from_status === "PROSES_PRODUKSI" && h.to_status === "PROSES_PRODUKSI" && h.note);

  const activeStepNumber = currentIdx !== -1 ? currentIdx + 1 : null;
  const isViewingPrevious = Boolean(viewingStep && viewingStep !== entry.status && passed.has(viewingStep));

  const stepGuides = {
    PERMINTAAN_MASUK: "Periksa identitas pelanggan, daftar produk, spesifikasi, dan catatan pesanan sebelum melanjutkan ke tahap penentuan harga & pembayaran DP.",
    MENUNGGU_PEMBAYARAN_DP: "Masukkan harga satuan dan biaya tambahan (jika ada), simpan penawaran, unduh Invoice DP 20%, lalu verifikasi pembayaran DP dari WhatsApp.",
    PESANAN_DIKONFIRMASI: "DP 20% sudah diverifikasi. Periksa spesifikasi dan atur jadwal jika diperlukan. Klik Mulai Produksi saat pengerjaan dimulai.",
    PROSES_PRODUKSI: "Kerjakan pesanan sesuai spesifikasi. Catat jika hasil QC belum lolos agar diperbaiki, atau konfirmasi jika QC lulus.",
    MENUNGGU_PELUNASAN: "Produksi dan QC selesai. Unduh Invoice Pelunasan, periksa bukti pelunasan sisa tagihan via WhatsApp, lalu konfirmasi pelunasan.",
    SIAP_DIKIRIM_SELESAI: "Pelunasan telah lunas. Barang siap dikirim atau diambil oleh pelanggan.",
  };

  return <>
    <section className="panel order-progress-panel" aria-label="Progress Pesanan">
      <div className="section-title"><h2>Progress pesanan</h2></div>
      <div className="order-progress-wrap">
        {info.isEndedNegative && (
          <div className="order-terminal-alert" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <strong>Pesanan {info.label}</strong>
              <p>{info.description}</p>
              {latestEndEntry?.note && <p className="order-terminal-reason">Alasan: {latestEndEntry.note}</p>}
            </div>
          </div>
        )}
        {entry.status === "DIBATALKAN" && entry.payments.length > 0 && (
          <section className="panel">
            <h3>Penyelesaian dana</h3>
            <p>Pembayaran diterima {money(entry.payments.reduce((sum, p) => sum + Number(p.amount), 0))}</p>
            {entry.refund ? <p>Dikembalikan {money(entry.refund.amount)} · {dateTime(entry.refund.verified_at)} · {entry.refund.note}</p> :
              <AdminForm action={settleRefund.bind(null, entry.id)} className="form-panel" submit="Catat penyelesaian"
                confirmText="Nominal sudah benar dan pengembalian sudah diselesaikan? Catatan ini hanya dapat disimpan sekali.">
                <p>Catat total yang sudah dikembalikan di luar situs. Isi 0 bila disepakati tanpa pengembalian. Tindakan ini tidak mengirim uang.</p>
                <label>Nominal pengembalian (Rp)<input name="amount" required inputMode="decimal" /></label>
                <label>Keterangan atau referensi bukti<textarea name="note" required maxLength={500} /></label>
              </AdminForm>}
          </section>
        )}
        <ol className="order-stepper" aria-label="Tahapan progres pesanan">
          {ORDER_STEPS.map((step, index) => {
            const finalDone = entry.status === "SIAP_DIKIRIM_SELESAI" && index === ORDER_STEPS.length - 1;
            const isRejected = entry.status === "DITOLAK" && passed.has(step.key);
            const isDone = !isRejected && (finalDone || (currentIdx !== -1 && index < currentIdx) || (info.isEndedNegative && passed.has(step.key)));
            const isActive = !info.isEndedNegative && !finalDone && index === currentIdx;
            const isSelected = viewingStep ? viewingStep === step.key : isActive;
            const stateClass = isRejected ? "is-rejected" : isDone ? "is-done" : isActive ? "is-active" : "is-pending";

            return <li key={step.key} className={`order-step ${stateClass}${isSelected ? " is-selected" : ""}`} aria-current={isActive ? "step" : undefined}>
              <div className="order-step-track" aria-hidden="true">
                <span className="order-step-node">
                  {isRejected ? <X size={15} strokeWidth={2.75} /> : isDone ? <Check size={15} strokeWidth={2.75} /> : index + 1}
                </span>
              </div>
              <div className="order-step-body">
                <strong className="order-step-title">{step.label}</strong>
                {isActive && <span className="step-state-badge is-active">Sedang Diproses</span>}
                {!isDone && !isActive && !isRejected && <span className="step-state-badge is-pending">Belum Dimulai</span>}
                {isDone && !finalDone && (
                  <button
                    type="button"
                    className="step-inspect-button"
                    onClick={() => setViewingStep(step.key)}
                  >
                    <Eye size={13} aria-hidden="true" /> {viewingStep === step.key ? "Sedang Dilihat" : "Lihat Detail"}
                  </button>
                )}
                {isActive && isViewingPrevious && (
                  <button
                    type="button"
                    className="step-inspect-button is-return"
                    onClick={() => setViewingStep(null)}
                  >
                    Kembali ke Tahap Aktif
                  </button>
                )}
              </div>
            </li>;
          })}
        </ol>
      </div>
    </section>

    <section aria-label="Kontainer Tahap Aktif">
      {isViewingPrevious ? (
        <StepReadOnlyDetail stepKey={viewingStep} entry={entry} onBackToActive={() => setViewingStep(null)} />
      ) : info.isEndedNegative ? (
        <div className="panel focused-step-panel">
          <div className="focused-step-header">
            <div>
              <span className="step-state-badge is-rejected">Status Akhir</span>
              <h2>Pesanan {info.label}</h2>
              <p>{info.description}</p>
            </div>
          </div>
          {latestEndEntry?.note && <p className="notice"><strong>Alasan:</strong> {latestEndEntry.note}</p>}
        </div>
      ) : (
        <div className="panel focused-step-panel">
          <div className="focused-step-header">
            <div>
              <span className="step-state-badge is-active">
                {entry.status === "SIAP_DIKIRIM_SELESAI" ? "Tahap Akhir" : "Sedang Diproses"}
              </span>
              <h2>Tahap {activeStepNumber} — {info.label}</h2>
              <p>{stepGuides[entry.status] || info.description}</p>
            </div>
          </div>

          {entry.status === "PERMINTAAN_MASUK" && (
            <div className="focused-step-grid">
              <div>
                <CustomerAndItemsSummary entry={entry} />
              </div>
              <div className="focused-step-actions">
                <h3>Konfirmasi tahap</h3>
                <AdminOrderControls inquiryId={entry.id} pricingRevision={entry.pricing_revision} currentStatus={entry.status} pricingSaved={pricingSaved} />
              </div>
            </div>
          )}

          {entry.status === "MENUNGGU_PEMBAYARAN_DP" && (
            <div className="focused-step-grid">
              <div>
                {!pricingSaved || editingPrice ? (
                  <>
                    <div className="step2-section-head">
                      <h3>Penentuan harga pesanan</h3>
                      {pricingSaved && (
                        <button type="button" className="button secondary" onClick={() => setEditingPrice(false)}>
                          Tutup Form
                        </button>
                      )}
                    </div>
                    <AdminOrderPricing key={entry.pricing_revision} entry={entry} onSaved={() => setEditingPrice(false)} />
                  </>
                ) : (
                  <>
                    <div className="step2-section-head">
                      <h3>Ringkasan penawaran &amp; DP 20%</h3>
                      <button type="button" className="button secondary" onClick={() => setEditingPrice(true)}>
                        <Pencil size={14} aria-hidden="true" /> Ubah Harga
                      </button>
                    </div>
                    <SavedQuoteSummary entry={entry} />
                  </>
                )}
                {pricingSaved && !editingPrice && (
                  <AdminInvoiceMenu
                    entry={entry}
                    type="dp"
                    key={entry.pricing_revision}
                  />
                )}
              </div>
              <div className="focused-step-actions">
                <h3>Verifikasi DP &amp; lanjutkan</h3>
                <AdminOrderControls inquiryId={entry.id} pricingRevision={entry.pricing_revision} currentStatus={entry.status} pricingSaved={pricingSaved && !editingPrice} />
              </div>
            </div>
          )}

          {entry.status === "PESANAN_DIKONFIRMASI" && <ProductionPlan key={entry.id} entry={entry} />}

          {entry.status === "PROSES_PRODUKSI" && (
            <div className="focused-step-grid">
              <div>
                <ProductionSummary entry={entry} />
                {qcNotes.length > 0 && (
                  <div className="readonly-block">
                    <h4>Catatan QC sebelumnya</h4>
                    <ul className="readonly-notes-list">
                      {qcNotes.map((item) => <li key={item.id}>{dateTime(item.created_at)}: {item.note}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              <div className="focused-step-actions">
                <h3>Tindakan produksi &amp; QC</h3>
                <AdminOrderControls inquiryId={entry.id} pricingRevision={entry.pricing_revision} currentStatus={entry.status} pricingSaved={pricingSaved} />
              </div>
            </div>
          )}

          {entry.status === "MENUNGGU_PELUNASAN" && (
            <div className="focused-step-grid">
              <div>
                <h3>Ringkasan pelunasan</h3>
                <dl className="info-list">
                  <div><dt>Total harga</dt><dd><strong>{money(entry.total_amount)}</strong></dd></div>
                  <div><dt>DP yang sudah dibayar</dt><dd>{money(entry.dp_amount)}</dd></div>
                  <div><dt>Sisa pembayaran</dt><dd><strong>{money(entry.remaining_amount)}</strong></dd></div>
                </dl>
                {pricingSaved && (
                  <AdminInvoiceMenu
                    entry={entry}
                    type="pelunasan"
                    key={entry.pricing_revision}
                  />
                )}
              </div>
              <div className="focused-step-actions">
                <h3>Verifikasi pelunasan</h3>
                <AdminOrderControls inquiryId={entry.id} pricingRevision={entry.pricing_revision} currentStatus={entry.status} pricingSaved={pricingSaved} />
              </div>
            </div>
          )}

          {entry.status === "SIAP_DIKIRIM_SELESAI" && (
            <div className="focused-step-grid">
              <div>
                <h3>Kesiapan pengiriman / pengambilan</h3>
                <p className="notice">Pesanan telah selesai diproduksi, lulus QC, dan berstatus lunas. Barang siap dikirim atau diambil oleh pelanggan.</p>
                <dl className="info-list">
                  <div><dt>Penerima</dt><dd>{entry.customer_name}</dd></div>
                  <div><dt>WhatsApp</dt><dd>{entry.customer_phone}</dd></div>
                  <div><dt>Alamat tujuan</dt><dd className="preserve">{entry.shipping_address}</dd></div>
                </dl>
                {entry.payment_status === "LUNAS" && pricingSaved && (
                  <AdminInvoiceMenu
                    entry={entry}
                    type="final"
                    key={entry.pricing_revision}
                  />
                )}
              </div>
              <div className="focused-step-actions">
                <h3>Status akhir</h3>
                <AdminOrderControls inquiryId={entry.id} pricingRevision={entry.pricing_revision} currentStatus={entry.status} pricingSaved={pricingSaved} />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  </>;
}
