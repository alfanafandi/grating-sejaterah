import { business, publicBusiness, salesNumber } from "./business.js";
import { cents, dimensionCents } from "./amount.js";
import { createHash } from "node:crypto";
import { one, rows, transaction } from "./db.mjs";
import { money, normalizeEmail, normalizeWhatsappNumber, surfaceLabels } from "./format.js";
import {
  calculateOrderTotals,
  canTransitionOrderStatus,
  requiresStatusReason,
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
  ].filter(Boolean).join("\n");
}

function whatsapp(id, items, data, company) {
  const recipient = salesNumber(company?.whatsapp_number);
  if (!recipient) {
    throw new InquiryError("Nomor WhatsApp bengkel belum dikonfigurasi. Coba lagi setelah menghubungi pengelola.", 503);
  }
  const lines = items.map((item) => `- ${item.name} — ${item.quantity} ${item.unit}`);
  const message = [
    "Permintaan Penawaran " + publicBusiness(company).name,
    `ID Pesanan: #${id}`,
    `Nama: ${data.customerName}`,

    "Daftar produk:",
    ...lines,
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
          "INSERT INTO inquiry_items (inquiry_id, product_id, quantity, product_name_snapshot, spec_snapshot, unit_price_snapshot, unit_snapshot, item_notes, requested_quantity, requested_price) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [header.insertId, request.productId, request.quantity, match.name, buildSpecSnapshot(match), match.price_type === "TETAP" ? match.base_price : null, match.unit, request.notes, request.quantity, match.price_type === "TETAP" ? match.base_price : null], connection,
        );
      }
      const company = await one("SELECT company_name, whatsapp_number FROM company_profiles WHERE id = 1", [], connection);
      const whatsappUrl = whatsapp(header.insertId, items, data, company);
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

export const pageSize = 25;
export function pageNumber(value) {
  return /^[1-9]\d{0,7}$/.test(String(value)) ? Number(value) : 1;
}

export function inquiries(status, recent = false, page = 1, extra = false) {
  const limit = recent ? 8 : pageSize + Number(Boolean(extra));
  const offset = recent ? 0 : (pageNumber(page) - 1) * pageSize;
  return rows(
    "SELECT id, customer_name, status, payment_status, total_amount, created_at FROM inquiries" + (status ? " WHERE status = ?" : "") +
    ` ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`, status ? [status] : [],
  );
}

export async function inquiry(id) {
  const header = await one(
    `SELECT id, customer_name, customer_phone, customer_email, shipping_address, custom_notes, status, payment_status,
            subtotal_amount, additional_fee, total_amount, dp_amount, remaining_amount, pricing_saved_at, pricing_revision,
            invoice_number, invoice_issued_at, production_start_date, production_due_date, production_notes, created_at
       FROM inquiries WHERE id = ?`, [id],
  );
  if (!header) return null;
  const [items, history, payments, refund] = await Promise.all([
    rows("SELECT * FROM inquiry_items WHERE inquiry_id = ? ORDER BY id", [id]),
    rows("SELECT id, inquiry_id, from_status, to_status, actor_id, actor_name, note, created_at FROM inquiry_status_history WHERE inquiry_id = ? ORDER BY created_at ASC, id ASC", [id]),
    rows("SELECT id, inquiry_id, payment_stage, amount, actor_id, actor_name, note, verified_at FROM inquiry_payments WHERE inquiry_id = ? ORDER BY verified_at ASC, id ASC", [id]),
    one("SELECT amount, note, verified_at FROM inquiry_refunds WHERE inquiry_id = ?", [id]),
  ]);
  return { ...header, items, history, payments, refund };
}

function checkPricingRevision(current, revision) {
  if (revision !== current.pricing_revision) {
    throw new InquiryError("Harga sudah berubah. Muat ulang halaman dan periksa penawaran terbaru.", 409);
  }
}

export async function saveInquiryPricing({ id, pricingRevision, items, additionalFee = 0, actorId = null, actorName = "Admin Bengkel", note = "" }) {
  const cleanNote = String(note || "").trim();
  if (cleanNote.length > 500) throw new InquiryError("Catatan maksimal 500 karakter.", 400);
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new InquiryError("Periksa rincian pesanan.");
  const normalizedItems = items.map(item => {
    const id = Number(item?.id);
    const quantity = Number(item?.quantity);
    const unitPrice = cents(item?.unitPrice);
    const sizeMode = item?.sizeMode === "CUSTOM" ? "CUSTOM" : "STANDAR";
    const pricingMethod = sizeMode === "CUSTOM" && item?.pricingMethod === "PER_M2" ? "PER_M2" : "SATUAN";
    let customLength = null;
    let customWidth = null;
    if (sizeMode === "CUSTOM") {
      const len = dimensionCents(item?.customLength);
      const wid = dimensionCents(item?.customWidth);
      if (!len || !wid) throw new InquiryError("Panjang dan lebar custom ukuran harus lebih dari 0.");
      customLength = len / 100;
      customWidth = wid / 100;
    }
    if (!Number.isInteger(id) || id < 1 || unitPrice === null) throw new InquiryError("Item atau harga tidak valid.");
    return { id, quantity, unitPrice: unitPrice / 100, sizeMode, customLength, customWidth, pricingMethod };
  });
  const totals = calculateOrderTotals(normalizedItems, additionalFee);
  if (!totals || !totals.dp) throw new InquiryError("Jumlah atau total tidak valid. Periksa batas nominal dan DP.");

  return transaction(async (connection) => {
    const current = await one(
      "SELECT id, status, payment_status, total_amount, pricing_saved_at, pricing_revision FROM inquiries WHERE id = ? FOR UPDATE",
      [id], connection,
    );
    if (!current) throw new InquiryError("Permintaan pesanan tidak ditemukan.", 404);
    if (current.status !== "MENUNGGU_PEMBAYARAN_DP" || current.payment_status !== "MENUNGGU_DP" ||
        await one("SELECT id FROM inquiry_payments WHERE inquiry_id = ? LIMIT 1", [id], connection)) {
      throw new InquiryError("Harga hanya bisa diubah sebelum verifikasi DP pada tahap pembayaran DP.", 409);
    }
    checkPricingRevision(current, pricingRevision);
    const stored = await rows("SELECT id FROM inquiry_items WHERE inquiry_id = ? FOR UPDATE", [id], connection);
    const submitted = new Set(normalizedItems.map(item => item.id));
    if (submitted.size !== normalizedItems.length || stored.length !== submitted.size || stored.some(item => !submitted.has(item.id))) {
      throw new InquiryError("Semua item pesanan harus disertakan tepat satu kali.", 409);
    }

    for (const item of normalizedItems) {
      const updated = await rows(
        "UPDATE inquiry_items SET quantity = ?, unit_price_snapshot = ?, size_mode = ?, custom_length = ?, custom_width = ?, pricing_method = ? WHERE id = ? AND inquiry_id = ?",
        [item.quantity, item.unitPrice, item.sizeMode, item.customLength, item.customWidth, item.pricingMethod, item.id, id], connection,
      );
      if (!updated.affectedRows) throw new InquiryError("Item pesanan tidak cocok.", 400);
    }

    await rows(
      "UPDATE inquiries SET pricing_revision = pricing_revision + 1, subtotal_amount = ?, additional_fee = ?, total_amount = ?, dp_amount = ?, remaining_amount = ?, pricing_saved_at = COALESCE(pricing_saved_at, UTC_TIMESTAMP()) WHERE id = ?",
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

function validProductionDate(value) {
  if (typeof value !== "string" || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function saveProductionPlan({ id, startDate, dueDate, notes, actorId = null, actorName = "Admin Bengkel" }) {
  if (!validProductionDate(startDate) || !validProductionDate(dueDate)) {
    throw new InquiryError("Tanggal mulai dan target selesai wajib diisi dengan tanggal valid (YYYY-MM-DD).");
  }
  if (dueDate < startDate) throw new InquiryError("Target selesai tidak boleh sebelum tanggal mulai.");
  if (notes != null && typeof notes !== "string") throw new InquiryError("Catatan produksi tidak valid.");
  const cleanNotes = notes?.trim() || null;
  if (cleanNotes && [...cleanNotes].length > 1000) throw new InquiryError("Catatan produksi maksimal 1000 karakter.");

  return transaction(async (connection) => {
    const current = await one("SELECT id, status FROM inquiries WHERE id = ? FOR UPDATE", [id], connection);
    if (!current) throw new InquiryError("Pesanan tidak ditemukan.", 404);
    if (current.status !== "PESANAN_DIKONFIRMASI") {
      throw new InquiryError("Rencana produksi hanya dapat disimpan pada tahap Pesanan Dikonfirmasi.", 409);
    }
    await rows(
      "UPDATE inquiries SET production_start_date = ?, production_due_date = ?, production_notes = ? WHERE id = ?",
      [startDate, dueDate, cleanNotes, id], connection,
    );
    await rows(
      "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note) VALUES (?, ?, ?, ?, ?, ?)",
      [id, current.status, current.status, actorId, actorName || "Admin Bengkel", `Rencana produksi disimpan: ${startDate} sampai ${dueDate}.`], connection,
    );
    return { id: current.id, status: current.status };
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

export async function transitionInquiryStatus({ id, pricingRevision, toStatus, actorId = null, actorName = "Admin Bengkel", note = "" }) {
  const cleanNote = String(note || "").trim();
  if (cleanNote.length > 500) throw new InquiryError("Catatan maksimal 500 karakter.", 400);

  return transaction(async (connection) => {
    const current = await one(
      "SELECT id, status, payment_status, total_amount, subtotal_amount, additional_fee, dp_amount, remaining_amount, pricing_saved_at, pricing_revision FROM inquiries WHERE id = ? FOR UPDATE",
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

    if (toStatus === "PESANAN_DIKONFIRMASI" || toStatus === "SIAP_DIKIRIM_SELESAI") {
      checkPricingRevision(current, pricingRevision);
      const lines = await rows("SELECT quantity, unit_price_snapshot, size_mode, custom_length, custom_width, pricing_method FROM inquiry_items WHERE inquiry_id = ? FOR UPDATE", [id], connection);
      const paid = await rows("SELECT payment_stage, amount FROM inquiry_payments WHERE inquiry_id = ? FOR UPDATE", [id], connection);
      verifyBalance(current, lines, paid, toStatus === "PESANAN_DIKONFIRMASI" ? "dp" : "pelunasan");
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

export function invoiceStage(type) {
  if (type === "dp") return "MENUNGGU_PEMBAYARAN_DP";
  if (type === "pelunasan") return "MENUNGGU_PELUNASAN";
  if (type === "final") return "SIAP_DIKIRIM_SELESAI";
  return null;
}

export async function issuedInvoice(id, type, revision, connection) {
  return one(
    "SELECT number AS invoiceNumber, issued_at AS invoiceIssuedAt, snapshot FROM inquiry_invoices WHERE inquiry_id = ? AND stage = ? AND revision = ?",
    [id, type, revision], connection,
  );
}

export async function ensureInquiryInvoice(id, type, revision) {
  return transaction(async (connection) => {
    const current = await one("SELECT * FROM inquiries WHERE id = ? FOR UPDATE", [id], connection);
    if (!current) throw new InquiryError("Pesanan tidak ditemukan.", 404);
    if (current.status !== invoiceStage(type) || !current.pricing_saved_at || Number(current.total_amount) <= 0 ||
        current.pricing_revision !== revision || (type === "final" && current.payment_status !== "LUNAS")) {
      throw new InquiryError("Tahap atau harga telah berubah. Muat ulang detail pesanan.", 409);
    }
    const previous = await issuedInvoice(id, type, revision, connection);
    if (previous) return previous;
    const items = await rows("SELECT * FROM inquiry_items WHERE inquiry_id = ? ORDER BY id", [id], connection);
    const payments = await rows("SELECT amount, payment_stage, verified_at, actor_name FROM inquiry_payments WHERE inquiry_id = ? ORDER BY verified_at ASC, id ASC", [id], connection);
    verifyBalance(current, items, payments, type);
    const company = business(await one("SELECT * FROM company_profiles WHERE id = 1", [], connection));
    const snapshot = {
      companyName: company.name, companyAddress: company.address,
      bankInfo: process.env.PAYMENT_BANK_INFO || "",
      entry: {
        id: current.id,
        items, payments, customer_name: current.customer_name, shipping_address: current.shipping_address,
        customer_phone: current.customer_phone, customer_email: current.customer_email, custom_notes: current.custom_notes,
        total_amount: current.total_amount, dp_amount: current.dp_amount,
        remaining_amount: current.remaining_amount, additional_fee: current.additional_fee,
        payment_status: current.payment_status,
      },
    };
    const code = type === "dp" ? "DP" : type === "pelunasan" ? "PL" : "FN";
    const number = `GS/INV/${id}/${code}/R${revision}`;
    await rows("INSERT INTO inquiry_invoices (inquiry_id, stage, revision, number, snapshot) VALUES (?, ?, ?, ?, ?)",
      [id, type, revision, number, JSON.stringify(snapshot)], connection);
    return issuedInvoice(id, type, revision, connection);
  });
}

function verifyBalance(current, items, payments, type) {
  const totals = calculateOrderTotals(
    items.map(item => ({
      quantity: item.quantity,
      unitPrice: item.unit_price_snapshot,
      sizeMode: item.size_mode,
      customLength: item.custom_length,
      customWidth: item.custom_width,
      pricingMethod: item.pricing_method,
    })),
    current.additional_fee,
  );
  const total = cents(current.total_amount);
  const due = cents(current.dp_amount);
  const paid = payments.reduce((sum, row) => sum + cents(row.amount), 0);
  const validPayments = type === "dp"
    ? payments.length === 0
    : type === "pelunasan"
      ? payments.length === 1 && payments[0].payment_stage === "DP" && paid === due
      : type === "final"
        ? payments.length >= 2 && paid >= total
        : false;
  if (!totals || !due || cents(totals.total) !== total || cents(totals.subtotal) !== cents(current.subtotal_amount) ||
      total !== due + cents(current.remaining_amount) || due >= total || !validPayments) {
    throw new InquiryError("Total, rincian, atau pembayaran tidak cocok. Periksa kembali sebelum melanjutkan.", 409);
  }
}

export async function recordRefund({ id, amount, note, actorId }) {
  const value = cents(amount);
  const reason = string(note, 500, "Keterangan pengembalian");
  if (value === null) throw new InquiryError("Nominal pengembalian tidak valid.");
  return transaction(async connection => {
    const current = await one("SELECT status FROM inquiries WHERE id = ? FOR UPDATE", [id], connection);
    if (current?.status !== "DIBATALKAN") throw new InquiryError("Pesanan belum dibatalkan.", 409);
    const { paid } = await one("SELECT SUM(amount) AS paid FROM inquiry_payments WHERE inquiry_id = ?", [id], connection);
    if (!cents(paid) || value > cents(paid)) throw new InquiryError("Periksa jumlah pembayaran terverifikasi.");
    if (await one("SELECT inquiry_id FROM inquiry_refunds WHERE inquiry_id = ?", [id], connection)) {
      throw new InquiryError("Penyelesaian dana sudah dicatat.", 409);
    }
    await rows("INSERT INTO inquiry_refunds (inquiry_id, amount, actor_id, note) VALUES (?, ?, ?, ?)",
      [id, value / 100, actorId, reason], connection);
  });
}
