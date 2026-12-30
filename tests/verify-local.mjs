// Windows Laragon integration test. All writes are confined to a fresh local instance.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import http from "node:http";
import { randomBytes, randomUUID } from "node:crypto";
import { spawnSync, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import mysql from "mysql2/promise";

const exe = process.env.MYSQLD_TEST_BIN || "C:/laragon/bin/mysql/mysql-8.0.30-winx64/bin/mysqld.exe";
assert.ok(fs.existsSync(exe), "Set MYSQLD_TEST_BIN to the local MySQL 8 executable");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gs-audit-"));
const password = randomBytes(25).toString("hex");
const initFile = path.join(dir, "init.sql");
const data = path.join(dir, "data");
const port = 34500 + Math.floor(Math.random() * 8000);
const preview = process.argv.includes("--browser");
Object.assign(process.env, {
  DB_HOST: "127.0.0.1", DB_PORT: String(port), DB_USER: "root", DB_PASSWORD: password,
  DB_NAME: "audit_gs", DB_SSL: "0", DB_SSL_CA: "", DEMO_MODE: "1", ADMIN_USERNAME: "audit",
  ADMIN_PASSWORD: preview ? "fixture-local-only" : randomBytes(20).toString("hex"),
  SALES_WHATSAPP: "", NEXT_TELEMETRY_DISABLED: "1", NODE_ENV: "production", COOKIE_SECURE: "0",
  VERCEL: "", BLOB_READ_WRITE_TOKEN: "", BLOB_STORE_ID: "", UPLOAD_DIR: path.join(dir, "media"),
  PAYMENT_BANK_INFO: "Simulasi lokal tanpa pembayaran",
});

let server, connection, pool, app, web;
try {
  fs.writeFileSync(initFile, "ALTER USER 'root'@'localhost' IDENTIFIED BY '" + password + "';\n");
  const args = ["--no-defaults", "--datadir=" + data, "--console", "--mysqlx=OFF", "--skip-log-bin", "--innodb-buffer-pool-size=32M"];
  const init = spawnSync(exe, [...args, "--initialize-insecure", "--init-file=" + initFile], { windowsHide: true, timeout: 50000 });
  assert.equal(init.status, 0, "Temporary MySQL initialization failed");
  fs.unlinkSync(initFile);
  server = spawn(exe, [...args, "--bind-address=127.0.0.1", "--port=" + port], { windowsHide: true });
  let ready = false;
  server.stderr.on("data", chunk => { if (chunk.toString().includes("ready for connections")) ready = true; });
  for (let i = 0; i < 120 && !ready && server.exitCode === null; i++) await delay(150);
  assert.ok(ready, "Temporary MySQL did not start");
  connection = await mysql.createConnection({ host: "127.0.0.1", port, user: "root", password });
  const [[check]] = await connection.query("SELECT @@datadir AS p");
  assert.equal(path.resolve(check.p), path.resolve(data));
  const baseline = spawnSync("git", ["show", "0f21850:sql/schema.sql"], { encoding: "utf8", windowsHide: true });
  assert.equal(baseline.status, 0, "Fetch the baseline commit 0f21850 for the migration test");
  await connection.query("CREATE DATABASE audit_gs CHARACTER SET utf8mb4");
  await connection.query("USE audit_gs");
  for (const sql of [baseline.stdout, fs.readFileSync("sql/upgrade-alfan-dev.sql", "utf8"), fs.readFileSync("sql/migrations/production-plan.sql", "utf8")]) {
    for (const statement of sql.split(";")) if (statement.trim()) await connection.query(statement);
  }
  const [changes] = await connection.query(`SELECT COLUMN_NAME FROM information_schema.columns
    WHERE table_schema=DATABASE() AND ((table_name='company_profiles' AND column_name='opening_hours')
      OR (table_name='inquiries' AND column_name IN ('pricing_revision','production_start_date','production_due_date','production_notes'))
      OR (table_name='inquiry_items' AND column_name IN ('requested_quantity','requested_price'))
      OR (table_name='inquiry_items' AND column_name='spec_snapshot' AND character_maximum_length=600)
      OR (table_name IN ('inquiry_invoices','inquiry_refunds') AND column_name='inquiry_id'))`);
  assert.equal(changes.length, 10);
  console.log("PASS migrasi dari 0f21850, 10/10 perubahan skema sebelum setup");
  for (let i = 0; i < 2; i++) {
    const result = spawnSync(process.execPath, ["scripts/setup.mjs"], { windowsHide: true, encoding: "utf8", timeout: 30000 });
    assert.equal(result.status, 0, result.stderr.slice(0, 400));
  }
  console.log("PASS setup MySQL sementara dua kali");
  const { db, rows, one } = await import("../lib/db.mjs");
  pool = db;
  const { verifyOrders } = await import("./orders.mysql.mjs");
  const { raw, step, lines } = await verifyOrders();
  const { storePhoto, discardUnreferencedPhoto, readPhoto } = await import("../lib/uploads.js");
  const sample = fs.readFileSync("docs/bukti-implementasi/01-katalog.png");
  const image = new File([sample], "uji.png", { type: "image/png" });
  const photo = await storePhoto(image);
  await rows("UPDATE portfolios SET image_url=? WHERE id=1", [photo]);
  await discardUnreferencedPhoto(photo, one);
  assert.ok(await readPhoto(path.basename(photo)));
  await rows("UPDATE portfolios SET image_url='/images/plain.webp' WHERE id=1");
  await discardUnreferencedPhoto(photo, one);
  assert.equal(await readPhoto(path.basename(photo)), null);
  await assert.rejects(storePhoto(new File([Buffer.alloc(2097153)], "large.jpg", { type: "image/jpeg" })), /2 MB/);
  await assert.rejects(storePhoto(new File([sample], "invalid.webp", { type: "image/webp" })), /JPEG/);
  console.log("PASS 14 PNG, penolakan ukuran dan jenis, foto bersama dipertahankan dan yatim dihapus");

  // Keep Next request mocks out of the HTTP server and use the saved profile below.
  const crud = spawnSync(process.execPath, ["tests/admin-crud.mjs", data], {
    windowsHide: true, encoding: "utf8", timeout: 30000,
  });
  assert.equal(crud.status, 0, crud.error?.message || crud.stderr.slice(0, 900));
  console.log("PASS sesi admin, profil, produk dan jasa aktif/nonaktif, portofolio, penggantian foto");

  const next = (await import("next")).default;
  web = http.createServer();
  await new Promise(resolve => web.listen(0, "127.0.0.1", resolve));
  app = next({ dev: false, dir: process.cwd(), hostname: "127.0.0.1", port: web.address().port });
  await app.prepare();
  web.on("request", app.getRequestHandler());
  const url = "http://127.0.0.1:" + web.address().port;
  const get = async (route, options = {}) => {
    const result = await fetch(url + route, { ...options, redirect: "manual", signal: AbortSignal.timeout(20000) });
    return { status: result.status, body: await result.text() };
  };
  for (const route of ["/", "/katalog", "/katalog/1", "/katalog/2", "/katalog/4", "/kontak", "/portofolio/1"]) {
    const { status, body } = await get(route);
    assert.equal(status, 200);
    const links = body.match(/href="https:\/\/wa\.me\/[^"]+"/g) || [];
    assert.ok(links.length >= 2 && links.every(link => link.includes("/6280000000000?")), route);
    assert.ok(body.includes("07.30–14.00"), route);
  }
  const key = randomUUID();
  const post = payload => get("/api/inquiries", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key }, body: JSON.stringify(payload) });
  const saved = await post(raw);
  assert.equal(saved.status, 201);
  assert.equal(new URL(JSON.parse(saved.body).whatsappUrl).pathname, "/6280000000000");
  assert.equal((await post(raw)).status, 200);
  assert.equal((await post({ ...raw, notes: "new" })).status, 409);
  assert.equal((await post({ ...raw, customerEmail: "" })).status, 400);
  console.log("PASS 01/08/10 semua tautan WA di 7 halaman dan draf RFQ sesuai profil, jam baru, HTTP 201/200/409/400");
  for (const route of ["/admin", "/admin/rfq", "/admin/rekap"]) assert.equal((await get(route)).status, 307);
  for (const route of ["/api/admin/inquiries", "/api/admin/inquiries/1"]) assert.equal((await get(route)).status, 401);
  assert.equal((await get("/api/admin/inquiries/1/status", { method: "PATCH" })).status, 401);
  for (const route of ["/checkout", "/keranjang", "/admin/login"]) assert.match((await get(route)).body, /name="robots" content="noindex/);
  const sitemap = (await get("/sitemap.xml")).body;
  assert.match(sitemap, /katalog\/1</);
  assert.doesNotMatch(sitemap, /checkout|admin|keranjang/);
  assert.match((await get("/robots.txt")).body, /sitemap.xml/);
  console.log("PASS 16 sitemap dan noindex, 3 pengalihan, 3 penolakan API tanpa sesi");
  const start = performance.now();
  const batch = await Promise.all(Array.from({ length: 100 }, async () => {
    const { status, body } = await get("/katalog");
    assert.ok(status === 200 && body.includes("Grating Polos") && body.includes("Grating Bergerigi"));
    return Math.round(performance.now() - start);
  }));
  batch.sort((a,b) => a - b);
  console.log("PASS 17 katalog lokal 100/100, p50/p95/maks ms", batch[49], batch[94], batch[99]);
  if (preview) {
    const { createInquiry, saveInquiryPricing } = await import("../lib/inquiries.js");
    await rows("UPDATE products SET dimensions='1.000 × 1.000 mm', bearing_bar='32 × 5 mm', pitch='30 × 100 mm', finishing='Galvanis' WHERE id=2");
    for (let i = 9; i <= 30; i++) {
      await rows("INSERT INTO products (id, category_id, name, description, unit, price_type, stock_status, dimensions, bearing_bar, pitch, finishing) VALUES (?,1,?,'Panel uji','lembar','CUSTOM','TERSEDIA','1000 × 1000 mm','25 × 3 mm','30 × 100 mm','Galvanis')", [i, "Panel " + i]);
    }
    for (const length of [1, 12, 30]) {
      const { id } = await createInquiry({ ...raw, items: Array.from({length}, (_, i) => ({ productId: i + 1, quantity: 1 })) }, randomUUID());
      await step(id, "MENUNGGU_PEMBAYARAN_DP");
      await saveInquiryPricing({ id, pricingRevision: 0, items: await lines(id) });
      if (length === 1) await step(id, "PESANAN_DIKONFIRMASI");
      console.log("Fixture", length, "baris, RFQ", id);
    }
    console.log("Browser preview", url);
    await Promise.race([new Promise(resolve => process.stdin.once("data",resolve)), delay(900000)]);
  }
} catch (error) {
  console.error(String(error.stack).split(password).join("***").slice(0,1000));
  process.exitCode = 1;
} finally {
  web?.closeAllConnections();
  web?.close();
  await app?.close();
  await pool?.end();
  if (connection) {
    await connection.query("SHUTDOWN").catch(() => {});
    await connection.end().catch(() => {});
  }
  if (server) {
    for (let i = 0; i < 60 && server.exitCode === null; i++) await delay(100);
    if (server.exitCode === null) server.kill();
  }
  if (path.dirname(path.resolve(dir)) === path.resolve(os.tmpdir()) && path.basename(dir).startsWith("gs-audit-")) {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  }
}
process.exit(process.exitCode || 0);
