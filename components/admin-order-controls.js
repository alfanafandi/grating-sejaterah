"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowRight, Ban, XCircle } from "lucide-react";
import { advanceInquiryStatus, recordQcFailureAction } from "@/lib/admin-actions";
import {
  canCancelOrder,
  canRejectOrder,
  nextOrderStep,
  requiresStatusReason,
  statusInfo,
} from "@/lib/order-status";

export function AdminOrderControls({ inquiryId, currentStatus, pricingSaved, pricingRevision, planPending = false }) {
  const [pending, startTransition] = useTransition();
  const [dialog, setDialog] = useState(null);
  const [note, setNote] = useState("");
  const [feedback, setFeedback] = useState(null);

  const currentInfo = statusInfo(currentStatus);
  const modal = useRef(null);
  useEffect(() => {
    if (!dialog) return;
    const node = modal.current;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, [dialog]);
  const nextStep = nextOrderStep(currentStatus);
  const allowReject = canRejectOrder(currentStatus);
  const allowCancel = canCancelOrder(currentStatus);
  const needPricingFirst = currentStatus === "MENUNGGU_PEMBAYARAN_DP" && !pricingSaved;

  function openStatusDialog(targetStatus) {
    const target = statusInfo(targetStatus);
    setDialog({
      mode: "status",
      target: targetStatus,
      pricingRevision,
      title: "Konfirmasi Perubahan Status",
      transitionText: `${currentInfo.label} → ${target.label}`,
      description: target.description,
      requireNote: requiresStatusReason(targetStatus),
      noteLabel: targetStatus === "DITOLAK"
        ? "Alasan penolakan (wajib diisi)"
        : targetStatus === "DIBATALKAN"
          ? "Alasan pembatalan (wajib diisi)"
          : "Catatan tambahan (opsional)",
      submitLabel: `Konfirmasi ${target.label}`,
    });
    setNote("");
    setFeedback(null);
  }

  function openQcFailDialog() {
    setDialog({
      mode: "qc_fail",
      target: "PROSES_PRODUKSI",
      title: "Catat QC Gagal",
      transitionText: `${currentInfo.label} · QC Gagal`,
      description: "Pesanan tetap berada pada status Proses Produksi agar perbaikan dapat dilakukan dan di-QC ulang.",
      requireNote: true,
      noteLabel: "Alasan kegagalan QC & pekerjaan perbaikan (wajib diisi)",
      submitLabel: "Simpan Catatan QC Gagal",
    });
    setNote("");
    setFeedback(null);
  }

  function closeDialog() {
    if (pending) return;
    setDialog(null);
    setNote("");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!dialog || pending) return;
    const trimmed = note.trim();
    if (dialog.requireNote && !trimmed) {
      setFeedback({ error: "Alasan atau catatan wajib diisi untuk tindakan ini." });
      return;
    }
    startTransition(async () => {
      const result = dialog.mode === "status"
        ? await advanceInquiryStatus(inquiryId, dialog.target, trimmed, dialog.pricingRevision)
        : await recordQcFailureAction(inquiryId, trimmed);
      if (result?.error) {
        setFeedback({ error: result.error });
        return;
      }
      setDialog(null);
      setNote("");
      setFeedback({ message: result.message });
    });
  }

  return <div className="order-controls">
    {feedback?.error && !dialog && <p className="form-error" role="alert">{feedback.error}</p>}
    {feedback?.message && <p className="notice" role="status">{feedback.message}</p>}

    {currentInfo.isTerminal ? (
      <p className="notice">
        Pesanan berada pada status akhir (<strong>{currentInfo.label}</strong>) dan tidak dapat dilanjutkan ke tahap berikutnya.
      </p>
    ) : (
      <>
        {nextStep && (
          <div className="order-next-box">
            <p className="order-next-hint">Tahap berikutnya: <strong>{nextStep.label}</strong></p>
            {needPricingFirst && (
              <p className="form-note">Simpan harga pesanan pada langkah ini terlebih dahulu sebelum mengonfirmasi pembayaran DP.</p>
            )}
            <button
              type="button"
              className="button primary full"
              disabled={needPricingFirst || pending || planPending}
              onClick={() => openStatusDialog(nextStep.key)}
            >
              <span>{currentInfo.nextActionLabel}</span>
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        )}

        {currentStatus === "PROSES_PRODUKSI" && (
          <button
            type="button"
            className="button secondary danger-action full"
            disabled={pending}
            onClick={openQcFailDialog}
          >
            <AlertTriangle size={16} aria-hidden="true" /> Catat QC Gagal (Perlu Perbaikan)
          </button>
        )}

        {currentStatus === "SIAP_DIKIRIM_SELESAI" && (
          <p className="notice">Pesanan telah mencapai tahap akhir (<strong>Siap Dikirim / Selesai</strong>).</p>
        )}

        {(allowReject || allowCancel) && (
          <div className="order-danger-actions">
            {allowReject && (
              <button type="button" className="button secondary danger-action" disabled={pending} onClick={() => openStatusDialog("DITOLAK")}>
                <XCircle size={16} aria-hidden="true" /> Tolak pesanan
              </button>
            )}
            {allowCancel && (
              <button type="button" className="button secondary danger-action" disabled={pending} onClick={() => openStatusDialog("DIBATALKAN")}>
                <Ban size={16} aria-hidden="true" /> Batalkan pesanan
              </button>
            )}
          </div>
        )}
      </>
    )}

    {dialog && (
      <dialog ref={modal} className="confirm-dialog panel" aria-labelledby="confirm-status-title"
        onCancel={event => { event.preventDefault(); closeDialog(); }}>
          <h3 id="confirm-status-title">{dialog.title}</h3>
          <p className="confirm-transition"><strong>{dialog.transitionText}</strong></p>
          <p>{dialog.description}</p>
          <form className="form-panel" onSubmit={handleSubmit}>
            <label>
              {dialog.noteLabel}
              <textarea
                name="note"
                rows={3}
                maxLength={500}
                required={dialog.requireNote}
                placeholder={dialog.requireNote ? "Tuliskan alasan secara jelas agar tercatat di riwayat..." : "Opsional: catatan tambahan atau bukti transfer..."}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            {feedback?.error && <p className="form-error" role="alert">{feedback.error}</p>}
            <div className="confirm-actions">
              <button type="button" className="button secondary" onClick={closeDialog} disabled={pending}>Batal</button>
              <button type="submit" className="button primary" disabled={pending}>
                {pending ? "Menyimpan..." : dialog.submitLabel}
              </button>
            </div>
          </form>
      </dialog>
    )}
  </div>;
}
