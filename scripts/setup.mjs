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
          let categoryId = categoryIds.get(category);
          if (!categoryId) {
            const [row] = await connection.execute("INSERT INTO categories (name) VALUES (?)", [category]);
            categoryId = row.insertId;
            categoryIds.set(category, categoryId);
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
