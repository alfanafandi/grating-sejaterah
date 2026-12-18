export const ORDER_STEPS = [
  {
    key: "PERMINTAAN_MASUK",
    label: "Permintaan Masuk",
    description: "Pesanan pelanggan masuk. Periksa identitas dan rincian produk sebelum penentuan harga.",
    nextActionLabel: "Lanjutkan ke Pembayaran DP",
  },
  {
    key: "MENUNGGU_PEMBAYARAN_DP",
    label: "Menunggu Pembayaran DP",
    description: "Tetapkan harga pesanan, terbitkan Invoice DP 20%, dan verifikasi pembayaran DP.",
    nextActionLabel: "Konfirmasi DP & Pesanan",
  },
  {
    key: "PESANAN_DIKONFIRMASI",
    label: "Pesanan Dikonfirmasi",
    description: "DP 20% terverifikasi dan pesanan disetujui untuk persiapan produksi.",
    nextActionLabel: "Mulai Produksi",
  },
  {
    key: "PROSES_PRODUKSI",
    label: "Proses Produksi",
    description: "Pesanan sedang dikerjakan hingga selesai produksi dan lulus Quality Control (QC).",
    nextActionLabel: "Selesaikan Produksi & QC",
  },
  {
    key: "MENUNGGU_PELUNASAN",
    label: "Menunggu Pelunasan",
    description: "Produksi dan QC selesai. Menunggu pelunasan sisa pembayaran 80%.",
    nextActionLabel: "Konfirmasi Pelunasan",
  },
  {
    key: "SIAP_DIKIRIM_SELESAI",
    label: "Siap Dikirim / Selesai",
    description: "Pelunasan lunas. Barang siap dikirim/diambil hingga diserahkan ke pelanggan.",
    nextActionLabel: null,
  },
];

export const TERMINAL_STATUSES = {
  DITOLAK: {
    key: "DITOLAK",
    label: "Ditolak",
    description: "Permintaan pesanan tidak dapat diterima oleh admin.",
  },
  DIBATALKAN: {
    key: "DIBATALKAN",
    label: "Dibatalkan",
    description: "Pesanan dibatalkan oleh pihak yang berwenang sesuai ketentuan sistem.",
  },
};

export const PAYMENT_STATUSES = {
  BELUM_DIBAYAR: { key: "BELUM_DIBAYAR", label: "Belum Dibayar", tone: "" },
  MENUNGGU_DP: { key: "MENUNGGU_DP", label: "Menunggu DP", tone: "pre_order" },
  DP_TERVERIFIKASI: { key: "DP_TERVERIFIKASI", label: "DP Terverifikasi", tone: "tersedia" },
  MENUNGGU_PELUNASAN: { key: "MENUNGGU_PELUNASAN", label: "Menunggu Pelunasan", tone: "pre_order" },
  LUNAS: { key: "LUNAS", label: "Lunas", tone: "tersedia" },
};

export const orderStatuses = Object.fromEntries([
  ...ORDER_STEPS.map((step) => [step.key, step.label]),
  ...Object.values(TERMINAL_STATUSES).map((item) => [item.key, item.label]),
]);

export function stepIndex(status) {
  return ORDER_STEPS.findIndex((step) => step.key === status);
}

export function statusInfo(status) {
  const step = ORDER_STEPS.find((item) => item.key === status);
  if (step) return { ...step, isTerminal: false, isEndedNegative: false };
  const special = TERMINAL_STATUSES[status];
  if (special) return { ...special, nextActionLabel: null, isTerminal: true, isEndedNegative: true };
  return { key: status, label: status || "Tidak diketahui", description: "", nextActionLabel: null, isTerminal: false, isEndedNegative: false };
}

export function paymentStatusInfo(status) {
  return PAYMENT_STATUSES[status] || PAYMENT_STATUSES.BELUM_DIBAYAR;
}

export function nextOrderStep(currentStatus) {
  const index = stepIndex(currentStatus);
  if (index === -1 || index >= ORDER_STEPS.length - 1) return null;
  return ORDER_STEPS[index + 1];
}

export function canRejectOrder(currentStatus) {
  return ["PERMINTAAN_MASUK", "MENUNGGU_PEMBAYARAN_DP"].includes(currentStatus);
}

export function canCancelOrder(currentStatus) {
  const index = stepIndex(currentStatus);
  return index !== -1 && index < ORDER_STEPS.length - 1;
}

export function canTransitionOrderStatus(fromStatus, toStatus) {
  if (!fromStatus || !toStatus || fromStatus === toStatus) return false;
  if (Object.hasOwn(TERMINAL_STATUSES, fromStatus)) return false;
  if (toStatus === "DITOLAK") return canRejectOrder(fromStatus);
  if (toStatus === "DIBATALKAN") return canCancelOrder(fromStatus);
  const next = nextOrderStep(fromStatus);
  return Boolean(next && next.key === toStatus);
}

export function requiresStatusReason(toStatus) {
  return toStatus === "DITOLAK" || toStatus === "DIBATALKAN";
}

export function statusBadgeTone(status) {
  if (status === "SIAP_DIKIRIM_SELESAI") return "tersedia";
  if (status === "DITOLAK" || status === "DIBATALKAN") return "habis";
  if (["PERMINTAAN_MASUK", "MENUNGGU_PEMBAYARAN_DP", "MENUNGGU_PELUNASAN"].includes(status)) return "pre_order";
  return "";
}

export function calculateOrderTotals(items, additionalFee = 0) {
  const subtotal = items.reduce((sum, item) => sum + Number(item.unitPrice || 0) * Number(item.quantity || 0), 0);
  const fee = Math.max(0, Number(additionalFee || 0));
  const total = subtotal + fee;
  const dp = Math.round(total * 0.2);
  const remaining = total - dp;
  return { subtotal, additionalFee: fee, total, dp, remaining };
}
