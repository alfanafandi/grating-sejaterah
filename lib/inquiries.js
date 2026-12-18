import { createHash } from "node:crypto";
import { one, rows, transaction } from "./db.mjs";
import { money, normalizeEmail, normalizeWhatsappNumber, surfaceLabels } from "./format.js";
import {
  calculateOrderTotals,
  canTransitionOrderStatus,
  requiresStatusReason,
  TERMINAL_STATUSES,
} from "./order-status.js";

export class InquiryError extends Error {
  constructor(message, status = 400, productId = null) {
    super(message);
    this.status = status;
    this.productId = productId;
  }
}

function string(value, max, label, required = true) {
  const clean = typeof value === "string" ? value.trim() : "";
  if ((required && !clean) || clean.length > max) throw new InquiryError(label + " tidak valid.");
  return clean;
}

function validate(data, key) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key || "")) {
    throw new InquiryError("Kunci pengajuan tidak valid.");
  }
  if (!Array.isArray(data?.items) || !data.items.length || data.items.length > 30) {
    throw new InquiryError("Keranjang harus berisi 1–30 item.");
  }
  const customerName = string(data.customerName, 100, "Nama");
  const customerPhone = normalizeWhatsappNumber(string(data.customerPhone, 30, "Nomor WhatsApp"));
  if (!customerPhone) throw new InquiryError("Periksa kembali nomor WhatsApp.");
  const customerEmail = normalizeEmail(string(data.customerEmail, 150, "Email"));
  if (!customerEmail) throw new InquiryError("Format email tidak valid.");
  const shippingAddress = string(data.shippingAddress, 255, "Alamat pengiriman");
  const notes = string(data.notes, 500, "Catatan", false);
  const items = data.items.map((item) => {
    if (!Number.isInteger(item?.productId) || item.productId < 1 || item.productId > 4294967295 ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99999) {
      throw new InquiryError("Produk atau jumlah tidak valid.");
    }
    return { productId: item.productId, quantity: item.quantity, notes: string(item.notes, 250, "Catatan item", false) };
  }).sort((a, b) => a.productId - b.productId);
  if (new Set(items.map((item) => item.productId)).size !== items.length) throw new InquiryError("Gabungkan jumlah untuk produk yang sama.");
  return { customerName, customerPhone, customerEmail, shippingAddress, notes, items };
}

function buildSpecSnapshot(match) {
  return [
    surfaceLabels[match.surface] ? `Permukaan: ${surfaceLabels[match.surface]}` : "",
    match.dimensions ? `Ukuran: ${match.dimensions}` : "",
    match.bearing_bar ? `Tebal Plat: ${match.bearing_bar}` : "",
    match.pitch ? `Jarak: ${match.pitch}` : "",
    match.finishing ? `Finishing: ${match.finishing}` : "",
  ].filter(Boolean).join("\n").slice(0, 255);
}

function whatsapp(id, items, data) {
  const recipient = process.env.SALES_WHATSAPP || "";
  if (!/^[1-9][0-9]{7,14}$/.test(recipient) && (recipient || process.env.DEMO_MODE !== "1")) {
    throw new InquiryError("Nomor WhatsApp bengkel belum dikonfigurasi. Coba lagi setelah menghubungi pengelola.", 503);
  }
  const lines = items.map((item) => `- ${item.name} — ${item.quantity} ${item.unit}`);
  const message = [
    "Permintaan Penawaran GRATING SEJAHTERA",
    `ID Pesanan: #${id}`,
    `Nama: ${data.customerName}`,

    "Daftar produk:",
    ...lines,
    "", ,
  ].join("\n");
  return "https://wa.me/" + recipient + "?text=" + encodeURIComponent(message);
}

export async function createInquiry(raw, key) {
  const data = validate(raw, key);
  const hash = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const findExisting = async () => {
    const record = await one(
      "SELECT id, status, request_hash, whatsapp_url FROM inquiries WHERE idempotency_key = ?", [key],
    );
    if (!record) return null;
    if (record.request_hash !== hash) throw new InquiryError("Kunci pengajuan telah dipakai untuk data berbeda.", 409);
    return { id: record.id, status: record.status, whatsappUrl: record.whatsapp_url, replay: true };
  };

  const existing = await findExisting();
  if (existing) return existing;
  try {
    return await transaction(async (connection) => {
      const header = await rows(
        "INSERT INTO inquiries (customer_name, customer_phone, customer_email, shipping_address, custom_notes, status, payment_status, idempotency_key, request_hash) VALUES (?, ?, ?, ?, ?, 'PERMINTAAN_MASUK', 'BELUM_DIBAYAR', ?, ?)",
        [data.customerName, data.customerPhone, data.customerEmail, data.shippingAddress, data.notes, key, hash], connection,
      );
      const items = [];
      for (const request of data.items) {
        const match = await one(
          "SELECT name, unit, price_type, base_price, surface, dimensions, bearing_bar, pitch, finishing FROM products WHERE id = ? AND is_active = TRUE AND stock_status <> 'HABIS' FOR UPDATE",
          [request.productId], connection,
        );
        if (!match) throw new InquiryError("Salah satu item sudah tidak tersedia. Perbarui keranjang Anda.", 409, request.productId);
        items.push({ ...request, ...match });
        await rows(
          "INSERT INTO inquiry_items (inquiry_id, product_id, quantity, product_name_snapshot, spec_snapshot, unit_price_snapshot, unit_snapshot, item_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          [header.insertId, request.productId, request.quantity, match.name, buildSpecSnapshot(match), match.price_type === "TETAP" ? match.base_price : null, match.unit, request.notes], connection,
        );
      }
      const whatsappUrl = whatsapp(header.insertId, items, data);
      await rows("UPDATE inquiries SET whatsapp_url = ? WHERE id = ?", [whatsappUrl, header.insertId], connection);
      await rows(
        "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note) VALUES (?, NULL, 'PERMINTAAN_MASUK', NULL, 'Sistem', 'Pesanan tersimpan. Menunggu konfirmasi WhatsApp dan pemeriksaan admin.')",
        [header.insertId], connection,
      );
      return { id: header.insertId, status: "PERMINTAAN_MASUK", whatsappUrl, replay: false };
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      const replay = await findExisting();
      if (replay) return replay;
    }
    throw error;
  }
}

export function inquiries(status, recent = false) {
  return rows(
    "SELECT id, customer_name, status, payment_status, total_amount, created_at FROM inquiries" + (status ? " WHERE status = ?" : "") +
    " ORDER BY created_at DESC, id DESC" + (recent ? " LIMIT 8" : ""), status ? [status] : [],
  );
}

export async function inquiry(id) {
  const header = await one(
    "SELECT id, customer_name, customer_phone, customer_email, shipping_address, custom_notes, status, payment_status, subtotal_amount, additional_fee, total_amount, dp_amount, remaining_amount, pricing_saved_at, invoice_number, invoice_issued_at, created_at FROM inquiries WHERE id = ?", [id],
  );
  if (!header) return null;
  const [items, history, payments] = await Promise.all([
    rows("SELECT * FROM inquiry_items WHERE inquiry_id = ? ORDER BY id", [id]),
    rows("SELECT id, inquiry_id, from_status, to_status, actor_id, actor_name, note, created_at FROM inquiry_status_history WHERE inquiry_id = ? ORDER BY created_at ASC, id ASC", [id]),
    rows("SELECT id, inquiry_id, payment_stage, amount, actor_id, actor_name, note, verified_at FROM inquiry_payments WHERE inquiry_id = ? ORDER BY verified_at ASC, id ASC", [id]),
  ]);
  return { ...header, items, history, payments };
}

export async function saveInquiryPricing({ id, items, additionalFee = 0, actorId = null, actorName = "Admin Bengkel", note = "" }) {
  const cleanNote = String(note || "").trim();
  if (cleanNote.length > 500) throw new InquiryError("Catatan maksimal 500 karakter.", 400);
  const fee = Number(additionalFee);
  if (!Number.isFinite(fee) || fee < 0 || fee > 999999999999) {
    throw new InquiryError("Biaya tambahan tidak valid.", 400);
  }
  if (!Array.isArray(items) || !items.length) throw new InquiryError("Item pesanan tidak ditemukan.", 400);

  const normalizedItems = items.map((item) => {
    const itemId = Number(item.id);
    const quantity = Number(item.quantity);
    const unitPrice = Number(item.unitPrice);
    if (!Number.isInteger(itemId) || itemId < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 99999) {
      throw new InquiryError("Jumlah produk tidak valid.", 400);
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || unitPrice > 999999999999) {
      throw new InquiryError("Harga satuan tidak valid.", 400);
    }
    return { id: itemId, quantity, unitPrice: Math.round(unitPrice * 100) / 100 };
  });

  const totals = calculateOrderTotals(normalizedItems, Math.round(fee * 100) / 100);
  if (totals.total <= 0) throw new InquiryError("Total harga pesanan harus lebih dari Rp0.", 400);

  return transaction(async (connection) => {
    const current = await one(
      "SELECT id, status, payment_status, total_amount, pricing_saved_at FROM inquiries WHERE id = ? FOR UPDATE",
      [id], connection,
    );
    if (!current) throw new InquiryError("Permintaan pesanan tidak ditemukan.", 404);
    if (Object.hasOwn(TERMINAL_STATUSES, current.status) || current.status === "SIAP_DIKIRIM_SELESAI") {
      throw new InquiryError("Harga tidak dapat diubah pada pesanan yang sudah berakhir.", 409);
    }
    const paidAlready = ["DP_TERVERIFIKASI", "MENUNGGU_PELUNASAN", "LUNAS"].includes(current.payment_status);
    if (paidAlready && !cleanNote) {
      throw new InquiryError("Perubahan harga setelah pembayaran DP wajib disertai catatan alasan.", 400);
    }

    for (const item of normalizedItems) {
      const updated = await rows(
        "UPDATE inquiry_items SET quantity = ?, unit_price_snapshot = ? WHERE id = ? AND inquiry_id = ?",
        [item.quantity, item.unitPrice, item.id, id], connection,
      );
      if (!updated.affectedRows) throw new InquiryError("Item pesanan tidak cocok.", 400);
    }

    await rows(
      "UPDATE inquiries SET subtotal_amount = ?, additional_fee = ?, total_amount = ?, dp_amount = ?, remaining_amount = ?, pricing_saved_at = COALESCE(pricing_saved_at, UTC_TIMESTAMP()) WHERE id = ?",
      [totals.subtotal, totals.additionalFee, totals.total, totals.dp, totals.remaining, id], connection,
    );

    const prevTotal = Number(current.total_amount || 0);
    const historyNote = current.pricing_saved_at
      ? `Perubahan harga: ${money(prevTotal)} → ${money(totals.total)} (DP 20%: ${money(totals.dp)})${cleanNote ? ` — Alasan: ${cleanNote}` : ""}`
      : `Harga pesanan disimpan: Total ${money(totals.total)}, DP 20% ${money(totals.dp)}, Sisa ${money(totals.remaining)}${cleanNote ? ` — ${cleanNote}` : ""}`;

    await rows(
      "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note) VALUES (?, ?, ?, ?, ?, ?)",
      [id, current.status, current.status, actorId, actorName || "Admin Bengkel", historyNote], connection,
    );

    return { id: Number(id), ...totals };
  });
}

export async function recordQcFailure({ id, note = "", actorId = null, actorName = "Admin Bengkel" }) {
  const cleanNote = String(note || "").trim();
  if (!cleanNote) throw new InquiryError("Catatan alasan kegagalan QC dan perbaikan wajib diisi.", 400);
  if (cleanNote.length > 500) throw new InquiryError("Catatan maksimal 500 karakter.", 400);

  return transaction(async (connection) => {
    const current = await one("SELECT id, status FROM inquiries WHERE id = ? FOR UPDATE", [id], connection);
    if (!current) throw new InquiryError("Permintaan pesanan tidak ditemukan.", 404);
    if (current.status !== "PROSES_PRODUKSI") {
      throw new InquiryError("Catatan QC gagal hanya dapat dilakukan pada tahap Proses Produksi.", 409);
    }
    await rows(
      "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note) VALUES (?, 'PROSES_PRODUKSI', 'PROSES_PRODUKSI', ?, ?, ?)",
      [id, actorId, actorName || "Admin Bengkel", `QC Gagal — perlu perbaikan: ${cleanNote}`], connection,
    );
    return { id: Number(id), status: current.status };
  });
}

export async function transitionInquiryStatus({ id, toStatus, actorId = null, actorName = "Admin Bengkel", note = "" }) {
  const cleanNote = String(note || "").trim();
  if (cleanNote.length > 500) throw new InquiryError("Catatan maksimal 500 karakter.", 400);

  return transaction(async (connection) => {
    const current = await one(
      "SELECT id, status, payment_status, total_amount, dp_amount, remaining_amount, pricing_saved_at FROM inquiries WHERE id = ? FOR UPDATE",
      [id], connection,
    );
    if (!current) throw new InquiryError("Permintaan pesanan tidak ditemukan.", 404);
    if (!canTransitionOrderStatus(current.status, toStatus)) {
      throw new InquiryError("Perubahan status tidak sesuai urutan tahapan.", 409);
    }
    if (requiresStatusReason(toStatus) && !cleanNote) {
      throw new InquiryError("Alasan penolakan atau pembatalan wajib diisi.", 400);
    }
    if (toStatus === "PESANAN_DIKONFIRMASI" && (!current.pricing_saved_at || Number(current.total_amount) <= 0)) {
      throw new InquiryError("Simpan harga pesanan terlebih dahulu sebelum mengonfirmasi pembayaran DP.", 409);
    }

    let nextPaymentStatus = current.payment_status;
    if (toStatus === "MENUNGGU_PEMBAYARAN_DP") nextPaymentStatus = "MENUNGGU_DP";
    else if (toStatus === "PESANAN_DIKONFIRMASI" && current.status === "MENUNGGU_PEMBAYARAN_DP") nextPaymentStatus = "DP_TERVERIFIKASI";
    else if (toStatus === "MENUNGGU_PELUNASAN") nextPaymentStatus = "MENUNGGU_PELUNASAN";
    else if (toStatus === "SIAP_DIKIRIM_SELESAI" && current.status === "MENUNGGU_PELUNASAN") nextPaymentStatus = "LUNAS";

    await rows(
      "UPDATE inquiries SET status = ?, payment_status = ? WHERE id = ?",
      [toStatus, nextPaymentStatus, id], connection,
    );

    await rows(
      "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note) VALUES (?, ?, ?, ?, ?, ?)",
      [id, current.status, toStatus, actorId, actorName || "Admin Bengkel", cleanNote], connection,
    );

    if (current.status === "MENUNGGU_PEMBAYARAN_DP" && toStatus === "PESANAN_DIKONFIRMASI") {
      await rows(
        "INSERT INTO inquiry_payments (inquiry_id, payment_stage, amount, actor_id, actor_name, note) VALUES (?, 'DP', ?, ?, ?, ?)",
        [id, current.dp_amount, actorId, actorName || "Admin Bengkel", cleanNote || "Pembayaran DP 20% terverifikasi admin."], connection,
      );
    } else if (current.status === "MENUNGGU_PELUNASAN" && toStatus === "SIAP_DIKIRIM_SELESAI") {
      await rows(
        "INSERT INTO inquiry_payments (inquiry_id, payment_stage, amount, actor_id, actor_name, note) VALUES (?, 'PELUNASAN', ?, ?, ?, ?)",
        [id, current.remaining_amount, actorId, actorName || "Admin Bengkel", cleanNote || "Pelunasan sisa pembayaran terverifikasi admin."], connection,
      );
    }

    return { id: Number(id), fromStatus: current.status, toStatus, paymentStatus: nextPaymentStatus };
  });
}

export async function ensureInquiryInvoice(id) {
  return transaction(async (connection) => {
    const current = await one(
      "SELECT id, invoice_number, invoice_issued_at, created_at FROM inquiries WHERE id = ? FOR UPDATE",
      [id], connection,
    );
    if (!current) throw new InquiryError("Permintaan pesanan tidak ditemukan.", 404);
    if (current.invoice_number) {
      return { invoiceNumber: current.invoice_number, invoiceIssuedAt: current.invoice_issued_at };
    }
    const year = new Date(current.created_at || Date.now()).getFullYear();
    const invoiceNumber = `GS/INV/${year}/${String(current.id).padStart(3, "0")}`;
    await rows(
      "UPDATE inquiries SET invoice_number = ?, invoice_issued_at = UTC_TIMESTAMP() WHERE id = ?",
      [invoiceNumber, id], connection,
    );
    const updated = await one("SELECT invoice_number, invoice_issued_at FROM inquiries WHERE id = ?", [id], connection);
    return { invoiceNumber: updated.invoice_number, invoiceIssuedAt: updated.invoice_issued_at };
  });
}
