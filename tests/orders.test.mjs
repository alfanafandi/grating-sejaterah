import test from "node:test";
import assert from "node:assert/strict";
import { cents, orderTotals } from "../lib/amount.js";
import { plainMoney } from "../lib/format.js";
import { ORDER_STEPS, nextOrderStep } from "../lib/order-status.js";
import { salesNumber, business } from "../lib/business.js";
import { waitForAssets } from "../lib/invoice-export.js";

test("nominal desimal dan batas kolom DECIMAL(15,2)", () => {
  for (const value of ["12500.50", "12.500,50", "12500,50", 12500.5]) assert.equal(cents(value), 1250050);
  for (const value of ["12.500", "1,999", "1e4", -1, "10000000000000", "12,500.50", ""]) assert.equal(cents(value), null);
  assert.equal(plainMoney("12500.50"), "12.500,5");
  assert.equal(orderTotals([{ unitPrice: "9999999999999.99", quantity: 2 }]), null);
  assert.equal(orderTotals([{ unitPrice: "9999999999999.99", quantity: 1 }], "0.01"), null);
  assert.deepEqual(orderTotals([{ unitPrice: "12.500,50", quantity: 2 }], "0,25"),
    {subtotal:25001,additionalFee:0.25,total:25001.25,dp:5000.25,remaining:20001});
});

test("lima tindakan aktif sesuai tujuan dan akhir tanpa aksi", () => {
  assert.deepEqual(ORDER_STEPS.map(s => s.nextActionLabel), [
    "Lanjutkan ke Pembayaran DP", "Konfirmasi DP & Pesanan", "Mulai Produksi",
    "Selesaikan Produksi & QC", "Konfirmasi Pelunasan", null,
  ]);
  for (const [i, step] of ORDER_STEPS.entries()) assert.equal(nextOrderStep(step.key), ORDER_STEPS[i+1] || null);
});

test("nomor profil diprioritaskan, URL kosong tidak pernah dibangun", () => {
  assert.equal(salesNumber("+6280000000000", "6281000000000"), "6280000000000");
  assert.equal(salesNumber("", "6281000000000"), "6281000000000");
  assert.equal(salesNumber("", ""), "6289687214715");
  assert.equal(salesNumber("invalid", ""), null);
  assert.equal(business({whatsapp_number:"6280000000000"}).displayPhone,"080000000000");
});

test("logo rusak atau macet mengakhiri ekspor dengan galat", async () => {
  const previous = globalThis.document;
  globalThis.document = {};
  try {
    await assert.rejects(waitForAssets({querySelectorAll:()=>[{complete:true,naturalWidth:0}]}), /Logo/);
    await assert.rejects(waitForAssets({querySelectorAll:()=>[{complete:false,decode:()=>new Promise(()=>{})}]}, 10), /habis/);
    await waitForAssets({querySelectorAll:()=>[{complete:true,naturalWidth:100}]});
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
});
