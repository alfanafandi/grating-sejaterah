import { AlertTriangle, Check, Clock, X } from "lucide-react";
import { dateTime, money } from "@/lib/format";
import { ORDER_STEPS, orderStatuses, paymentStatusInfo, statusInfo, stepIndex } from "@/lib/order-status";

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

export function PaymentStatusBadge({ status }) {
  const info = paymentStatusInfo(status);
  return <span className={"stock " + info.tone}>{info.label}</span>;
}

export function OrderStepProgress({ status, history = [], isCompleted = false }) {
  const info = statusInfo(status);
  const currentIdx = stepIndex(status);
  const passed = passedStepKeys(status, history);
  const latestEndEntry = info.isEndedNegative
    ? [...history].reverse().find((item) => item.to_status === status)
    : null;

  return <div className="order-progress-wrap">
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
    <ol className="order-stepper" aria-label="Tahapan progres pesanan">
      {ORDER_STEPS.map((step, index) => {
        const finalDone = status === "SIAP_DIKIRIM_SELESAI" && index === ORDER_STEPS.length - 1;
        const isRejected = status === "DITOLAK" && passed.has(step.key);
        const isDone = !isRejected && (finalDone || (currentIdx !== -1 && index < currentIdx) || (info.isEndedNegative && passed.has(step.key)));
        const isActive = !info.isEndedNegative && !finalDone && index === currentIdx;
        const stateClass = isRejected ? "is-rejected" : isDone ? "is-done" : isActive ? "is-active" : "is-pending";
        return <li key={step.key} className={`order-step ${stateClass}`} aria-current={isActive ? "step" : undefined}>
          <div className="order-step-track" aria-hidden="true">
            <span className="order-step-node">
              {isRejected ? <X size={15} strokeWidth={2.75} /> : isDone ? <Check size={15} strokeWidth={2.75} /> : index + 1}
            </span>
          </div>
          <div className="order-step-body">
            <strong className="order-step-title">{step.label}</strong>
          </div>
        </li>;
      })}
    </ol>
  </div>;
}

export function OrderPricingSummary({ entry, payments = [], showActors = true }) {
  const hasPrice = Boolean(entry.pricing_saved_at) && Number(entry.total_amount) > 0;
  return <div className="order-pricing-summary">
    <div className="order-pricing-head">
      <span>Status pembayaran</span>
      <PaymentStatusBadge status={entry.payment_status} />
    </div>
    {hasPrice ? (
      <dl className="info-list">
        <div><dt>Subtotal produk</dt><dd>{money(entry.subtotal_amount)}</dd></div>
        <div><dt>Biaya tambahan</dt><dd>{money(entry.additional_fee)}</dd></div>
        <div><dt>Total harga</dt><dd><strong>{money(entry.total_amount)}</strong></dd></div>
        <div><dt>DP (20%)</dt><dd><strong>{money(entry.dp_amount)}</strong></dd></div>
        <div><dt>Sisa pembayaran (80%)</dt><dd><strong>{money(entry.remaining_amount)}</strong></dd></div>
      </dl>
    ) : (
      <p className="notice">Rincian harga resmi akan ditetapkan oleh admin setelah pemeriksaan pesanan.</p>
    )}
    {showActors && payments.length > 0 && (
      <div className="order-payment-logs">
        <h3>Verifikasi pembayaran</h3>
        <ul>
          {payments.map((pay) => <li key={pay.id}>
            <div>
              <strong>{pay.payment_stage === "DP" ? "DP 20%" : "Pelunasan"} — {money(pay.amount)}</strong>
              <small>Diverifikasi oleh {pay.actor_name} · {dateTime(pay.verified_at)}</small>
              {pay.note && <small>{pay.note}</small>}
            </div>
          </li>)}
        </ul>
      </div>
    )}
  </div>;
}

export function OrderStatusHistory({ history = [], showActor = true }) {
  if (!history.length) return <p className="empty">Belum ada riwayat perubahan status.</p>;
  return <ol className="order-timeline">
    {history.map((item) => {
      const fromLabel = item.from_status ? (orderStatuses[item.from_status] || item.from_status) : null;
      const toLabel = orderStatuses[item.to_status] || item.to_status;
      const title = !fromLabel
        ? toLabel
        : item.from_status === item.to_status
          ? `${toLabel} (Catatan)`
          : `${fromLabel} → ${toLabel}`;
      return <li key={item.id} className="order-timeline-item">
        <span className="order-timeline-dot" aria-hidden="true" />
        <div className="order-timeline-content">
          <div className="order-timeline-head">
            <strong>{title}</strong>
            <span className="order-timeline-time"><Clock size={14} aria-hidden="true" /> {dateTime(item.created_at)}</span>
          </div>
          {showActor && <p className="order-timeline-actor">Oleh: {item.actor_name || "Admin Bengkel"}</p>}
          {item.note && <p className="order-timeline-note preserve">{item.note}</p>}
        </div>
      </li>;
    })}
  </ol>;
}
