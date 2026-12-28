import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rows, one } from "../lib/db.mjs";
import { createInquiry, inquiry, saveInquiryPricing, transitionInquiryStatus, ensureInquiryInvoice,
  issuedInvoice, recordQcFailure, recordRefund, inquiries } from "../lib/inquiries.js";
import { monthlyReport } from "../lib/monthly-report.js";

// Imported by the isolated runner only. Refuse ordinary application databases.
export async function verifyOrders() {
  const target = await one("SELECT DATABASE() AS name, @@port AS port");
  assert.equal(target.name, "audit_gs");
  assert.equal(target.port, Number(process.env.DB_PORT));
  assert.equal(process.env.DB_HOST, "127.0.0.1");
  assert.equal((await one("SELECT COUNT(*) AS n FROM inquiries")).n, 0);
  const raw = { customerName: "Audit Lokal", customerPhone: "08000000000", customerEmail: "dummy@example.test",
    shippingAddress: "Bengkel uji", items: [{ productId: 1, quantity: 2 }, { productId: 2, quantity: 3 }] };
  const step = (id, toStatus, note = "") => transitionInquiryStatus({ id, toStatus, note });
  const lines = async id => (await inquiry(id)).items.map(i => ({ id: i.id, quantity: i.quantity, unitPrice: 200000 }));
  const conflict = error => error.status === 409;
  const key = randomUUID();
  await rows("UPDATE products SET price_type='TETAP', base_price=12500.50 WHERE id=1");
  await rows("UPDATE products SET dimensions=REPEAT('a',100), pitch=REPEAT('b',100), bearing_bar=REPEAT('c',100), finishing='Lapisan akhir' WHERE id=2");
  const [a,b] = await Promise.all([createInquiry(raw,key), createInquiry(raw,key)]);
  assert.equal(a.id, b.id);
  assert.notEqual(a.replay, b.replay);
  const url = new URL(a.whatsappUrl);
  assert.equal(url.pathname, "/6289687214715");
  assert.match(url.searchParams.get("text"), /Grating Polos — 2 lembar[\s\S]+Grating Bergerigi — 3 lembar/);
  await assert.rejects(createInquiry({ ...raw, notes: "beda" }, key), conflict);
  await assert.rejects(createInquiry({ ...raw, items: [raw.items[0], { productId: 9999, quantity: 1 }] }, randomUUID()), conflict);
  assert.equal((await one("SELECT COUNT(*) AS n FROM inquiries")).n, 1);
  const id = a.id;
  const initial = await inquiry(id);
  assert.equal(initial.items.length, 2);
  assert.ok(initial.items[1].spec_snapshot.length > 255);
  assert.ok(initial.items[1].spec_snapshot.endsWith("Lapisan akhir"));
  console.log("PASS 01/11/12 RFQ konkuren satu ID, item kedua gagal rollback, nomor WA dan spesifikasi panjang");

  const items = await lines(id);
  await assert.rejects(ensureInquiryInvoice(id, "dp", 0), conflict);
  await step(id, "MENUNGGU_PEMBAYARAN_DP");
  await assert.rejects(step(id, "PESANAN_DIKONFIRMASI"), conflict);
  await saveInquiryPricing({ id, items });
  await assert.rejects(saveInquiryPricing({ id, items: [items[0]] }), conflict);
  await assert.rejects(saveInquiryPricing({ id, items: [items[0], items[0]] }), conflict);
  await assert.rejects(saveInquiryPricing({ id, items: [items[0], { ...items[1], id: 999 }] }), conflict);
  assert.equal(Number((await inquiry(id)).total_amount), 1000000);
  console.log("PASS 04 total Rp1.000.000 tetap setelah tiga penolakan item hilang, ganda, dan asing");

  const invoice = await ensureInquiryInvoice(id, "dp", 1);
  const replay = await ensureInquiryInvoice(id, "dp", 1);
  assert.equal(replay.invoiceNumber, invoice.invoiceNumber);
  await saveInquiryPricing({ id, items: [{ ...items[0], quantity: 4, unitPrice: 100000 }, items[1]] });
  await assert.rejects(ensureInquiryInvoice(id, "dp", 1), conflict);
  const revision = await ensureInquiryInvoice(id, "dp", 2);
  assert.notEqual(revision.invoiceNumber, invoice.invoiceNumber);
  assert.equal(revision.snapshot.entry.items[0].quantity, 4);
  assert.equal(revision.snapshot.entry.items[0].requested_quantity, 2);
  assert.equal(Number(revision.snapshot.entry.items[0].requested_price), 12500.50);
  assert.equal((await issuedInvoice(id,"dp",1)).snapshot.entry.items[0].quantity, 2);
  await step(id, "PESANAN_DIKONFIRMASI");
  await step(id, "PROSES_PRODUKSI");
  await recordQcFailure({ id, note: "Pengujian ulang" });
  await assert.rejects(saveInquiryPricing({ id, items: items.map(i => ({ ...i, unitPrice: 400000 })), note: "revisi" }), conflict);
  await step(id, "MENUNGGU_PELUNASAN");
  const final = await ensureInquiryInvoice(id, "pelunasan", 2);
  assert.notEqual(final.invoiceNumber,revision.invoiceNumber);
  console.log("PASS 06 revisi dan tahap unik, snapshot asli utuh", invoice.invoiceNumber, revision.invoiceNumber, final.invoiceNumber);
  await rows("UPDATE inquiry_payments SET amount=100000 WHERE inquiry_id=?", [id]);
  await assert.rejects(step(id, "SIAP_DIKIRIM_SELESAI"), conflict);
  await rows("UPDATE inquiry_payments SET amount=200000 WHERE inquiry_id=?", [id]);
  await step(id, "SIAP_DIKIRIM_SELESAI");
  await assert.rejects(step(id, "SIAP_DIKIRIM_SELESAI"), conflict);
  const done = await inquiry(id);
  assert.equal(done.payment_status, "LUNAS");
  assert.deepEqual(done.payments.map(p => Number(p.amount)), [200000,800000]);
  console.log("PASS 02/03 revisi setelah DP ditolak, selisih diblokir, Rp200.000 + Rp800.000 = Rp1.000.000");

  const cancel = (await createInquiry(raw,randomUUID())).id;
  await step(cancel, "MENUNGGU_PEMBAYARAN_DP");
  await saveInquiryPricing({ id: cancel, items: await lines(cancel) });
  await step(cancel, "PESANAN_DIKONFIRMASI");
  await step(cancel, "DIBATALKAN", "Tes");
  const refund = { id: cancel, amount: "150000", note: "Dikembalikan manual", actorId: 1 };
  await assert.rejects(recordRefund({ ...refund, amount: "200001" }));
  await recordRefund(refund);
  await assert.rejects(recordRefund(refund), conflict);
  await rows("UPDATE inquiry_payments SET verified_at=IF(payment_stage='DP','2026-01-31 16:59:59','2026-01-31 17:00:00')");
  await rows("UPDATE inquiry_refunds SET verified_at='2026-01-31 17:00:00'");
  const [jan,feb] = await monthlyReport({year:2026,month:0});
  assert.deepEqual([jan.income,feb.gross,feb.refunded,feb.income], [400000,800000,150000,650000]);
  console.log("PASS 07 batas WIB, Januari neto 400000, Februari bruto 800000, pengembalian 150000, neto 650000");

  for (let index = 0; index < 26; index++) await createInquiry(raw,randomUUID());
  const first = await inquiries("PERMINTAAN_MASUK");
  const second = await inquiries("PERMINTAAN_MASUK", false, 2);
  assert.equal(first.length, 25);
  assert.equal(second.length, 1);
  assert.equal(new Set([...first,...second].map(i=>i.id)).size, 26);
  console.log("PASS 17 paginasi 26 RFQ aktif menjadi 25 + 1 tanpa duplikasi");
  return { raw, step, lines };
}
