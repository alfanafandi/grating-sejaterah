import { readFile, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";

try { process.loadEnvFile(".env.local"); } catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const { databaseName, connectionOptions } = await import("../lib/db.mjs");
const demo = process.env.DEMO_MODE === "1";
if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) throw new Error("DB_NAME hanya menerima huruf, angka, dan garis bawah.");
const username = process.env.ADMIN_USERNAME || "admin";
const password = process.env.ADMIN_PASSWORD;
if (password && (password.length < 12 || Buffer.byteLength(password) > 72)) {
  throw new Error("ADMIN_PASSWORD harus minimal 12 karakter dan maksimal 72 byte.");
}

let connection;
try {
  connection = await mysql.createConnection({ ...connectionOptions, database: databaseName });
} catch (error) {
  if (error.code !== "ER_BAD_DB_ERROR") throw error;
  const server = await mysql.createConnection(connectionOptions);
  try {
    await server.query("CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci", [databaseName]);
  } finally {
    await server.end();
  }
  connection = await mysql.createConnection({ ...connectionOptions, database: databaseName });
}
try {
  const schema = await readFile(new URL("../sql/schema.sql", import.meta.url), "utf8");
  for (const statement of schema.split(";").filter((entry) => entry.trim())) {
    await connection.query(statement);
  }
  const [[statusCol]] = await connection.execute(
    "SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'inquiries' AND COLUMN_NAME = 'status'",
    [databaseName],
  );
  const targetEnum = "ENUM('PERMINTAAN_MASUK','MENUNGGU_PEMBAYARAN_DP','PESANAN_DIKONFIRMASI','PROSES_PRODUKSI','MENUNGGU_PELUNASAN','SIAP_DIKIRIM_SELESAI','DITOLAK','DIBATALKAN')";
  if (statusCol && (statusCol.COLUMN_TYPE.includes("'MENUNGGU_KONFIRMASI_WA'") || statusCol.COLUMN_TYPE.includes("'BARU'") || !statusCol.COLUMN_TYPE.includes("'SIAP_DIKIRIM_SELESAI'"))) {
    await connection.query(
      "ALTER TABLE inquiries MODIFY COLUMN status ENUM('BARU','PENAWARAN_DIKIRIM','DIPROSES','SELESAI','BATAL','PERMINTAAN_DITERIMA','SEDANG_DITINJAU','MENUNGGU_KONFIRMASI','PESANAN_DIKONFIRMASI','PROSES_PRODUKSI','QUALITY_CONTROL','SIAP_DIKIRIM','PESANAN_SELESAI','DITOLAK','DIBATALKAN','MENUNGGU_KONFIRMASI_WA','PERMINTAAN_MASUK','PEMERIKSAAN_PESANAN','PENENTUAN_HARGA','MENUNGGU_PEMBAYARAN_DP','VERIFIKASI_DP','MENUNGGU_PELUNASAN','VERIFIKASI_PELUNASAN','SIAP_DIKIRIM_SELESAI') NOT NULL DEFAULT 'PERMINTAAN_MASUK'",
    );
    const statusMap = [
      ["BARU", "PERMINTAAN_MASUK"],
      ["PERMINTAAN_DITERIMA", "PERMINTAAN_MASUK"],
      ["MENUNGGU_KONFIRMASI_WA", "PERMINTAAN_MASUK"],
      ["SEDANG_DITINJAU", "PERMINTAAN_MASUK"],
      ["PEMERIKSAAN_PESANAN", "PERMINTAAN_MASUK"],
      ["PENAWARAN_DIKIRIM", "PERMINTAAN_MASUK"],
      ["MENUNGGU_KONFIRMASI", "PERMINTAAN_MASUK"],
      ["PENENTUAN_HARGA", "PERMINTAAN_MASUK"],
      ["VERIFIKASI_DP", "MENUNGGU_PEMBAYARAN_DP"],
      ["DIPROSES", "PROSES_PRODUKSI"],
      ["QUALITY_CONTROL", "PROSES_PRODUKSI"],
      ["VERIFIKASI_PELUNASAN", "MENUNGGU_PELUNASAN"],
      ["SIAP_DIKIRIM", "SIAP_DIKIRIM_SELESAI"],
      ["PESANAN_SELESAI", "SIAP_DIKIRIM_SELESAI"],
      ["SELESAI", "SIAP_DIKIRIM_SELESAI"],
      ["BATAL", "DIBATALKAN"],
    ];
    for (const [legacy, modern] of statusMap) {
      await connection.execute("UPDATE inquiries SET status = ? WHERE status = ?", [modern, legacy]);
    }
    await connection.query(
      `ALTER TABLE inquiries MODIFY COLUMN status ${targetEnum} NOT NULL DEFAULT 'PERMINTAAN_MASUK'`,
    );
  }
  const inquiryExtraCols = [
    ["customer_email", "VARCHAR(150) NOT NULL DEFAULT '' AFTER customer_phone"],
    ["payment_status", "ENUM('BELUM_DIBAYAR','MENUNGGU_DP','DP_TERVERIFIKASI','MENUNGGU_PELUNASAN','LUNAS') NOT NULL DEFAULT 'BELUM_DIBAYAR'"],
    ["subtotal_amount", "DECIMAL(15,2) NOT NULL DEFAULT 0"],
    ["additional_fee", "DECIMAL(15,2) NOT NULL DEFAULT 0"],
    ["total_amount", "DECIMAL(15,2) NOT NULL DEFAULT 0"],
    ["dp_amount", "DECIMAL(15,2) NOT NULL DEFAULT 0"],
    ["remaining_amount", "DECIMAL(15,2) NOT NULL DEFAULT 0"],
    ["pricing_revision", "INT UNSIGNED NOT NULL DEFAULT 0"],
    ["pricing_saved_at", "DATETIME NULL"],
    ["invoice_number", "VARCHAR(32) NULL UNIQUE"],
    ["invoice_issued_at", "DATETIME NULL"],
    ["production_start_date", "DATE NULL"],
    ["production_due_date", "DATE NULL"],
    ["production_notes", "VARCHAR(1000) NULL"],
  ];
  for (const [colName, colDef] of inquiryExtraCols) {
    const [[col]] = await connection.execute(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'inquiries' AND COLUMN_NAME = ?",
      [databaseName, colName],
    );
    if (!col) await connection.query(`ALTER TABLE inquiries ADD COLUMN ${colName} ${colDef}`);
  }
  const [[specCol]] = await connection.execute(
    "SELECT CHARACTER_MAXIMUM_LENGTH AS size FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'inquiry_items' AND COLUMN_NAME = 'spec_snapshot'",
    [databaseName],
  );
  if (!specCol) {
    await connection.query("ALTER TABLE inquiry_items ADD COLUMN spec_snapshot VARCHAR(600) NOT NULL DEFAULT '' AFTER product_name_snapshot");
  } else if (Number(specCol.size) < 600) {
    await connection.query("ALTER TABLE inquiry_items MODIFY spec_snapshot VARCHAR(600) NOT NULL DEFAULT ''");
  }
  for (const [table, column, definition] of [
    ["inquiry_items", "requested_quantity", "INT UNSIGNED NULL"],
    ["inquiry_items", "requested_price", "DECIMAL(15,2) NULL"],
    ["inquiry_items", "size_mode", "ENUM('STANDAR','CUSTOM') NOT NULL DEFAULT 'STANDAR'"],
    ["inquiry_items", "custom_length", "DECIMAL(10,2) NULL"],
    ["inquiry_items", "custom_width", "DECIMAL(10,2) NULL"],
    ["inquiry_items", "pricing_method", "ENUM('SATUAN','PER_M2') NOT NULL DEFAULT 'SATUAN'"],
    ["company_profiles", "opening_hours", "VARCHAR(80) NOT NULL DEFAULT '08.00–16.00'"],
  ]) {
    const [[found]] = await connection.execute(
      "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ?",
      [databaseName, table, column],
    );
    if (!found) await connection.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  const [[invStageCol]] = await connection.execute(
    "SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'inquiry_invoices' AND COLUMN_NAME = 'stage'",
    [databaseName],
  );
  if (invStageCol && !invStageCol.COLUMN_TYPE.includes("'final'")) {
    await connection.query("ALTER TABLE inquiry_invoices MODIFY COLUMN stage ENUM('dp','pelunasan','final') NOT NULL");
  }
  await connection.query(
    "INSERT INTO inquiry_status_history (inquiry_id, from_status, to_status, actor_id, actor_name, note, created_at) " +
    "SELECT i.id, NULL, i.status, NULL, 'Sistem', 'Status awal pesanan tercatat saat migrasi sistem.', i.created_at " +
    "FROM inquiries i LEFT JOIN inquiry_status_history h ON h.inquiry_id = i.id WHERE h.id IS NULL",
  );
  const [[existing]] = await connection.execute("SELECT id FROM users WHERE username = ?", [username]);
  if (!existing) {
    const initialPassword = password || (demo ? randomBytes(18).toString("base64url") : "");
    if (!initialPassword) throw new Error("Isi ADMIN_PASSWORD untuk membuat akun awal.");
    if (!password) {
      await writeFile(".env.local", "\nADMIN_PASSWORD=" + initialPassword + "\n", { flag: "a" });
      console.log("Kata sandi admin lokal dibuat dan disimpan ke .env.local.");
    }
    await connection.execute("INSERT INTO users (username, name, password_hash) VALUES (?, ?, ?)", [
      username, "Admin Bengkel", await bcrypt.hash(initialPassword, 12),
    ]);
  }
  await connection.execute(
    "INSERT IGNORE INTO company_profiles (id, company_name, description, address, maps_url, email, whatsapp_number, capacity, quality) VALUES (1, ?, ?, ?, '', '', ?, '', '')",
    ["GRATING SEJAHTERA", "Bengkel steel grating galvanis dan fabrikasi besi untuk kebutuhan proyek.", "Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.", "6289687214715"],
  );
  for (const column of ["about_content", "why_choose"]) {
    try {
      await connection.query(`ALTER TABLE company_profiles ADD COLUMN ${column} TEXT NULL`);
    } catch (error) {
      if (error.code !== "ER_DUP_FIELDNAME") throw error;
    }
  }
  const [[categoryTypeCol]] = await connection.execute(
    "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'categories' AND COLUMN_NAME = 'type'",
    [databaseName],
  );
  if (!categoryTypeCol) {
    await connection.query("ALTER TABLE categories ADD COLUMN type ENUM('PRODUK','JASA') NOT NULL DEFAULT 'PRODUK' AFTER name");
  }
  const [[legacyNameIndex]] = await connection.execute(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'categories' AND INDEX_NAME = 'name' AND NON_UNIQUE = 0 LIMIT 1",
    [databaseName],
  );
  const [[typedNameIndex]] = await connection.execute(
    "SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'categories' AND INDEX_NAME = 'categories_name_type_unique' LIMIT 1",
    [databaseName],
  );
  if (legacyNameIndex) {
    await connection.query("ALTER TABLE categories DROP INDEX name");
  }
  if (!typedNameIndex) {
    await connection.query("ALTER TABLE categories ADD UNIQUE KEY categories_name_type_unique (name, type)");
  }
  if (!categoryTypeCol) {
    await connection.query(`
      UPDATE categories c
      SET c.type = 'JASA'
      WHERE EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.type = 'JASA')
        AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id AND p.type = 'PRODUK')
    `);
  }
  if (demo) {
    const drainageProject = [
      "Pemasangan grating pada saluran drainase",
      "Dokumentasi panel grating yang dipasang sebagai penutup saluran drainase.",
      "/images/drainage-installation.webp",
    ];
    await connection.execute(
      "UPDATE portfolios SET project_title = ?, description = ?, image_url = ? WHERE project_title = ? AND description = ? AND image_url = ? AND client_name = '' AND location = '' AND completion_date IS NULL AND is_published = TRUE",
      [...drainageProject, "Penerapan grating untuk platform", "Ilustrasi penggunaan kisi baja sebagai lantai platform dan akses pemeliharaan.", "/images/platform-walkway.webp"],
    );
    const [[existingCategory]] = await connection.query("SELECT COUNT(*) AS total FROM categories");
    if (!existingCategory.total) {
      await connection.beginTransaction();
      try {
        const samples = [
          ["Drainase", "Grating Polos", "PRODUK", "PLAIN", "Panel kisi dengan permukaan polos untuk penutup saluran.", "1.000 × 1.000 mm", "25 × 3 mm", "30 × 100 mm", "Galvanis celup panas", "lembar", "CUSTOM", null, "TERSEDIA", "/images/plain.webp"],
          ["Platform", "Grating Bergerigi", "PRODUK", "SERRATED", "Panel bergigi untuk area kerja dan jalur pejalan kaki.", "Menyesuaikan gambar kerja", "32 × 5 mm", "30 × 100 mm", "Galvanis celup panas", "lembar", "CUSTOM", null, "PRE_ORDER", "/images/serrated.webp"],
          ["Tangga", "Anak Tangga Grating", "PRODUK", "SERRATED", "Anak tangga kisi baja dengan pelat samping untuk pemasangan.", "750 × 250 mm", "25 × 3 mm", "30 × 100 mm", "Galvanis celup panas", "unit", "CUSTOM", null, "TERSEDIA", "/images/stair.webp"],
          ["Jasa Fabrikasi", "Jasa Las", "JASA", null, "Pengelasan untuk menyambung komponen logam sesuai kebutuhan proyek.", "Menyesuaikan gambar kerja", "", "", "Menyesuaikan permintaan", "pekerjaan", "CUSTOM", null, "TERSEDIA", "/images/grating-workshop.webp"],
          ["Jasa Fabrikasi", "Jasa Tekuk", "JASA", null, "Penekukan plat pada garis dan sudut yang ditentukan dalam gambar kerja.", "Menyesuaikan gambar kerja", "", "", "Menyesuaikan permintaan", "pekerjaan", "CUSTOM", null, "TERSEDIA", "/images/grating-workshop.webp"],
          ["Jasa Fabrikasi", "Jasa Bending", "JASA", null, "Pembentukan logam mengikuti bentuk atau profil yang dibutuhkan proyek.", "Menyesuaikan gambar kerja", "", "", "Menyesuaikan permintaan", "pekerjaan", "CUSTOM", null, "TERSEDIA", "/images/grating-workshop.webp"],
          ["Jasa Fabrikasi", "Jasa Potong", "JASA", null, "Pemotongan plat sesuai ukuran dan bentuk komponen dalam gambar kerja.", "Menyesuaikan gambar kerja", "", "", "Menyesuaikan permintaan", "pekerjaan", "CUSTOM", null, "TERSEDIA", "/images/grating-workshop.webp"],
          ["Jasa Fabrikasi", "Fabrikasi Lainnya", "JASA", null, "Pengerjaan komponen logam sesuai spesifikasi proyek, termasuk layanan galvanisasi.", "Menyesuaikan gambar kerja", "", "", "Galvanis / sesuai proyek", "pekerjaan", "CUSTOM", null, "TERSEDIA", "/images/grating-workshop.webp"],
        ];
        const categoryIds = new Map();
        for (const [category, name, type, surface, description, dimensions, bearing, pitch, finishing, unit, priceType, price, stock, image] of samples) {
          const key = `${type}:${category}`;
          let categoryId = categoryIds.get(key);
          if (!categoryId) {
            const [row] = await connection.execute("INSERT INTO categories (name, type) VALUES (?, ?)", [category, type]);
            categoryId = row.insertId;
            categoryIds.set(key, categoryId);
          }
          await connection.execute(
            "INSERT INTO products (category_id, name, type, surface, description, dimensions, bearing_bar, pitch, finishing, unit, price_type, base_price, stock_status, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [categoryId, name, type, surface, description, dimensions, bearing, pitch, finishing, unit, priceType, price, stock, image],
          );
        }
        await connection.execute(
          "INSERT INTO portfolios (project_title, description, image_url, is_published) VALUES (?, ?, ?, TRUE)",
          drainageProject,
        );
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      }
    }
  }
  console.log("Basis data siap digunakan.");
} finally {
  await connection.end();
}
