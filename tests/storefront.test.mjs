import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { matchesCatalog } from "../lib/catalog-search.js";
import { addItem, createAttempts, restoreCart, updateItem } from "../lib/cart-state.js";
import { publicUrls, siteOrigin } from "../lib/site-url.js";
import { publicBusiness } from "../lib/business.js";

test("nama publik mengikuti produksi dan tidak menimpa nama profil lain", () => {
  for (const company_name of [undefined, "GRATING SEJAHTERA", "Grating Sejatera", "UD Grating Sejahterah"]) {
    const profile = { company_name };
    assert.equal(publicBusiness(profile).name, "UD Grating Sejahterah");
    assert.equal(profile.company_name, company_name);
  }
  assert.equal(publicBusiness({ company_name: "Bengkel Uji" }).name, "Bengkel Uji");
});

test("pencarian ukuran, bearing bar, pitch dan permukaan", () => {
  const item = { bearing_bar: "30 × 3 mm", pitch: "41mm x 100mm", surface: "PLAIN", dimensions: "1 × 6 m" };
  for (const query of ["30x3", "bearing   BAR 30mm X 3mm", "Pitch 41 × 100 mm", "41x100", "1x6m", "polos", ""]) {
    assert.ok(matchesCatalog(item, query), query);
  }
  assert.equal(matchesCatalog(item, "40x5"), false);
  assert.equal(matchesCatalog({}, "pitch"), false);
});

const rows = Array.from({ length: 30 }, (_, i) => ({ productId: i + 1, quantity: 1, notes: "uji" }));

test("jenis ke-31 ditolak, produk lama tetap bisa ditambah sampai 99.999", () => {
  assert.match(addItem(rows, 31, 1).error, /30 jenis/);
  const full = addItem(rows, 1, 99998).items;
  assert.deepEqual(full[0], { ...rows[0], quantity: 99999 });
  const rejected = addItem(full, 1, 1);
  assert.match(rejected.error, /99.999/);
  assert.equal(rejected.items, full);
  assert.equal(rows[0].quantity, 1);
  for (const quantity of [0, -1, 1.5, 100000, "2"]) {
    assert.ok(addItem(rows, 2, quantity).error);
    assert.deepEqual(updateItem(rows, 2, { quantity }), rows);
  }
});

test("pemulihan membuang data rusak, duplikat dan kelebihan jenis", () => {
  assert.deepEqual(restoreCart(null), { items: [], discarded: false });
  for (const raw of ["{", "null", "{}"]) assert.equal(restoreCart(raw).discarded, true);
  const bad = [null, { productId: 0, quantity: 1 }, { productId: 2, quantity: 100000 },
    { ...rows[0], notes: {} }, { ...rows[0], notes: "a".repeat(251) }];
  const raw = JSON.stringify([...bad, rows[0], ...rows, { productId: 31, quantity: 1 }]);
  assert.deepEqual(restoreCart(raw), { items: rows, discarded: true });
});

test("kunci percobaan ulang bertahan ketika akses penyimpanan ditolak", () => {
  const attempts = createAttempts(() => { throw Error("blocked"); }, randomUUID);
  const first = attempts.get("a");
  assert.equal(first.persisted, false);
  assert.notEqual(attempts.get("b").key, first.key);
  assert.deepEqual(attempts.get("a"), first);
  attempts.clear();
  assert.notEqual(attempts.get("a").key, first.key);
});

test("kunci dari sesi tetap dipakai saat penulisan gagal dan diabaikan setelah sukses", () => {
  const key = randomUUID();
  const storage = { getItem: () => JSON.stringify({ hash: "a", key }),
    setItem() { throw Error("quota"); }, removeItem() { throw Error("blocked"); } };
  const attempts = createAttempts(() => storage, randomUUID);
  assert.deepEqual(attempts.get("a"), { key, persisted: false });
  attempts.clear();
  assert.notEqual(attempts.get("a").key, key);
});

test("URL deployment dan sitemap hanya berisi halaman publik", () => {
  assert.equal(siteOrigin({ SITE_URL: "ftp://invalid.example" }), "https://grating-sejaterah.vercel.app");
  const origin = siteOrigin({ VERCEL_PROJECT_PRODUCTION_URL: "toko.example", VERCEL_URL: "preview.example" });
  assert.equal(origin, "https://toko.example");
  assert.equal(siteOrigin({ NEXT_PUBLIC_SITE_URL: "https://toko.example/path/" }), origin);
  const urls = publicUrls(origin, [{ id: 7 }], [{ id: 12 }]);
  assert.deepEqual(urls.map(({ url }) => new URL(url).pathname),
    ["/", "/katalog", "/portofolio", "/profil", "/kontak", "/katalog/7", "/portofolio/12"]);
});
