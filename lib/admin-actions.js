"use server";

import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { one, rows, transaction } from "./db.mjs";
import { contentColumns, contentVersion } from "./content-version";
import { requireAdmin, sessionCookie, tokenHash } from "./auth";
import { cents, amountHint } from "./amount";
import { discardPhoto, discardUnreferencedPhoto, storePhoto } from "./uploads";
import { recordRefund, InquiryError, ensureInquiryInvoice, recordQcFailure, saveInquiryPricing, saveProductionPlan, transitionInquiryStatus } from "./inquiries";
import { normalizeEmail, statuses } from "./format";
import { sanitizeProfileHtml } from "./rich-text";

const sessionAge = 8 * 60 * 60;
const invalidLogin = { error: "Nama pengguna atau kata sandi tidak cocok." };

export async function signIn(_state, form) {
  const username = String(form.get("username") || "").trim();
  const password = String(form.get("password") || "");
  if (!username || username.length > 50 || !password || Buffer.byteLength(password) > 72) return invalidLogin;
  const user = await one("SELECT id, password_hash FROM users WHERE username = ?", [username]);
  const fallbackHash = "$2b$12$CcTThTELlfpWjPIhRlyP/OvMkHw5TX/WH7EKrxv6JvWbC4y8MWFGK";
  if (!await bcrypt.compare(password, user?.password_hash || fallbackHash) || !user) return invalidLogin;
  const token = randomBytes(32).toString("hex");
  await rows("DELETE FROM admin_sessions WHERE expires_at <= UTC_TIMESTAMP()");
  await rows("INSERT INTO admin_sessions VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? SECOND))", [
    tokenHash(token), user.id, sessionAge,
  ]);
  (await cookies()).set(sessionCookie, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.COOKIE_SECURE === "1", path: "/", maxAge: sessionAge,
  });
  redirect("/admin");
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (token) await rows("DELETE FROM admin_sessions WHERE token_hash = ?", [tokenHash(token)]);
  jar.delete(sessionCookie);
  redirect("/admin/login");
}

const collections = { produk: "products", portofolio: "portfolios" };

function read(form, name, max, label, required = false) {
  const value = String(form.get(name) || "").trim();
  if ((required && !value) || value.length > max) throw new Error(label + " tidak valid.");
  return value;
}

function choice(form, name, values, label) {
  const value = form.get(name);
  if (!values.includes(value)) throw new Error(label + " tidak valid.");
  return value;
}

async function resolveCategoryId(type, previousCategoryId = null) {
  if (previousCategoryId) {
    const current = await one("SELECT id, type FROM categories WHERE id = ?", [previousCategoryId]);
    if (current && current.type === type) return current.id;
  }
  const result = await rows(
    "INSERT INTO categories (name, type) VALUES (?, ?) ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)",
    [type === "JASA" ? "Jasa" : "Produk", type],
  );
  return result.insertId;
}

async function productFields(form, previousCategoryId = null) {
  const type = choice(form, "type", ["PRODUK", "JASA"], "Kategori");
  const categoryId = await resolveCategoryId(type, previousCategoryId);
  const surface = choice(form, "surface", ["", "PLAIN", "SERRATED"], "Permukaan");
  const priceType = choice(form, "price_type", ["TETAP", "CUSTOM"], "Jenis harga");
  const basePrice = cents(read(form, "base_price", 24, "Harga"));
  if (priceType === "TETAP" && basePrice === null) throw new Error(amountHint);
  return {
    category_id: categoryId, type, surface: type === "PRODUK" && surface ? surface : null, price_type: priceType,
    base_price: priceType === "TETAP" ? basePrice / 100 : null,
    name: read(form, "name", 150, "Nama produk", true),
    description: read(form, "description", 3000, "Deskripsi", true),
    dimensions: read(form, "dimensions", 100, "Dimensi"),
    bearing_bar: read(form, "bearing_bar", 100, "Bearing bar"),
    pitch: read(form, "pitch", 100, "Pitch"),
    finishing: read(form, "finishing", 100, "Finishing"),
    unit: read(form, "unit", 32, "Satuan", true),
    stock_status: choice(form, "stock_status", ["TERSEDIA", "PRE_ORDER", "HABIS"], "Status ketersediaan"),
    is_active: form.has("is_active"),
  };
}

function projectFields(form) {
  const completion = read(form, "completion_date", 10, "Tanggal selesai");
  if (completion && (!/^\d{4}-\d{2}-\d{2}$/.test(completion) || !Number.isFinite(Date.parse(completion)) ||
    new Date(completion).toISOString().slice(0, 10) !== completion)) throw new Error("Tanggal selesai tidak valid.");
  return {
    project_title: read(form, "project_title", 150, "Judul proyek", true),
    client_name: read(form, "client_name", 100, "Nama klien"),
    location: read(form, "location", 150, "Lokasi"),
    completion_date: completion || null,
    description: read(form, "description", 3000, "Deskripsi proyek", true),
    is_published: form.has("is_published"),
  };
}

function profileFields(form) {
  const maps = read(form, "maps_url", 512, "Tautan peta");
  if (maps) {
    const url = URL.parse(maps);
    if (!url || url.protocol !== "https:" || !["www.google.com", "maps.google.com", "maps.app.goo.gl", "goo.gl"].includes(url.hostname)) {
      throw new Error("Gunakan tautan HTTPS Google Maps.");
    }
  }
  const phone = read(form, "whatsapp_number", 20, "Nomor WhatsApp").replace(/^\+/, "");
  if (phone && !/^[1-9][0-9]{7,14}$/.test(phone)) throw new Error("Isi nomor WhatsApp dalam format internasional.");
  const email = read(form, "email", 100, "Email");
  if (email && !normalizeEmail(email)) throw new Error("Format email tidak valid.");
  const aboutContent = sanitizeProfileHtml(read(form, "about_content", 20000, "Tentang Kami"));

  return {
    opening_hours: read(form, "opening_hours", 80, "Jam operasional", true),
    email, maps_url: maps, whatsapp_number: phone,
    company_name: read(form, "company_name", 150, "Nama usaha", true),
    description: read(form, "description", 5000, "Profil usaha", true),
    about_content: aboutContent,
    address: read(form, "address", 255, "Alamat", true),
    capacity: read(form, "capacity", 3000, "Kapasitas"),
    quality: read(form, "quality", 3000, "Mutu dan legalitas"),
  };
}

function databaseError(error) {
  if (error.code === "ER_DUP_ENTRY") return "Nama kategori sudah digunakan pada jenis ini.";
  if (error.code === "ER_ROW_IS_REFERENCED_2") return "Pindahkan produk atau jasa dari kategori ini sebelum menghapusnya.";
  if (error.code === "ER_NO_REFERENCED_ROW_2") return "Pilihan kategori sudah berubah. Muat ulang halaman.";
  if (!error.code) return error.message;
  console.error("Perubahan admin gagal", error.code);
  return "Perubahan belum tersimpan. Coba lagi.";
}

async function checkContent(section, id, form, connection) {
  if (!Object.hasOwn(collections, section)) throw new Error("Bagian tidak valid.");
  const entry = await one(
    "SELECT id, " + contentColumns[section].join(", ") + " FROM " + collections[section] +
      " WHERE id = ?" + (connection ? " FOR UPDATE" : ""),
    [id], connection,
  );
  if (!entry) throw new Error("Data sudah tidak tersedia.");
  if (form?.get("content_version") !== contentVersion(section, entry)) {
    throw new Error("Data sudah berubah. Muat ulang halaman sebelum melanjutkan.");
  }
  return entry;
}

export async function saveContent(section, id, _state, form) {
  await requireAdmin();
  let uploaded = "";
  let retired = "";
  try {
    const table = section === "profil" ? "company_profiles" : collections[section];
    if (!table) throw new Error("Bagian tidak valid.");
    const previous = id && section !== "profil" ? await checkContent(section, id, form) : null;

    let fields;
    if (section === "produk") fields = await productFields(form, previous?.category_id ?? null);
    if (section === "portofolio") fields = projectFields(form);
    if (section === "profil") fields = profileFields(form);
    if (["produk", "portofolio"].includes(section)) {
      uploaded = await storePhoto(form.get("image"));
      if (uploaded) {
        fields.image_url = uploaded;
        retired = previous?.image_url;
      }
    }
    const columns = Object.keys(fields);
    const values = Object.values(fields);
    if (id) {
      const update = connection => rows(
        "UPDATE " + table + " SET " + columns.map((column) => column + " = ?").join(", ") + " WHERE id = ?",
        [...values, id], connection,
      );
      // Recheck under lock after validation and upload, immediately before writing.
      const updated = previous ? await transaction(async connection => {
        await checkContent(section, id, form, connection);
        return update(connection);
      }) : await update();
      if (!updated.affectedRows) throw new Error("Data sudah tidak tersedia.");
    } else {
      await rows("INSERT INTO " + table + " (" + columns.join(", ") + ") VALUES (" + values.map(() => "?").join(", ") + ")", values);
    }
  } catch (error) {
    await discardPhoto(uploaded);
    return { error: databaseError(error) };
  }
  await discardUnreferencedPhoto(retired, one);
  revalidatePath("/", "layout");
  if (section === "profil") return { message: "Profil usaha tersimpan." };
  redirect("/admin/" + section);
}

export async function removeContent(section, id, _state, form) {
  await requireAdmin();
  try {
    const previous = await transaction(async connection => {
      const entry = await checkContent(section, id, form, connection);
      const sql = section === "produk"
        ? "UPDATE products SET is_active = FALSE WHERE id = ?"
        : "DELETE FROM portfolios WHERE id = ?";
      await rows(sql, [id], connection);
      return entry;
    });
    if (section === "portofolio") await discardUnreferencedPhoto(previous.image_url, one);
  } catch (error) {
    return { error: databaseError(error) };
  }
  revalidatePath("/", "layout");
  redirect("/admin/" + section);
}

export async function saveProductionPlanAction(id, plan) {
  const admin = await requireAdmin();
  try {
    await saveProductionPlan({
      id: Number(id), startDate: plan?.startDate, dueDate: plan?.dueDate, notes: plan?.notes,
      actorId: admin.id, actorName: admin.name || "Admin Bengkel",
    });
  } catch (error) {
    return { error: error instanceof InquiryError ? error.message : databaseError(error) };
  }
  revalidatePath("/admin/rfq/" + id);
  return { message: "Rencana produksi tersimpan." };
}

export async function saveOrderPricingAction(id, payload) {
  const admin = await requireAdmin();
  try {
    await saveInquiryPricing({
      id: Number(id),
      items: payload?.items,
      pricingRevision: payload?.pricingRevision,
      additionalFee: payload?.additionalFee,
      actorId: admin.id,
      actorName: admin.name || "Admin Bengkel",
      note: payload?.note || "",
    });
  } catch (error) {
    if (error instanceof InquiryError) return { error: error.message };
    return { error: databaseError(error) };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/rfq");
  revalidatePath("/admin/rfq/" + id);
  return { message: "Rincian harga pesanan dan DP 20% berhasil disimpan." };
}

export async function ensureInvoiceNumberAction(id, type, revision) {
  await requireAdmin();
  try {
    const result = await ensureInquiryInvoice(Number(id), type, revision);
    return result;
  } catch (error) {
    if (error instanceof InquiryError) return { error: error.message };
    return { error: databaseError(error) };
  }
}

export async function recordQcFailureAction(id, note = "") {
  const admin = await requireAdmin();
  try {
    await recordQcFailure({
      id: Number(id),
      note,
      actorId: admin.id,
      actorName: admin.name || "Admin Bengkel",
    });
  } catch (error) {
    if (error instanceof InquiryError) return { error: error.message };
    return { error: databaseError(error) };
  }
  revalidatePath("/admin/rfq/" + id);
  return { message: "Catatan QC gagal berhasil disimpan ke riwayat." };
}

export async function advanceInquiryStatus(id, targetStatus, note = "", pricingRevision) {
  const admin = await requireAdmin();
  if (typeof targetStatus !== "string" || !Object.hasOwn(statuses, targetStatus)) {
    return { error: "Status tujuan tidak valid." };
  }
  try {
    await transitionInquiryStatus({
      id,
      toStatus: targetStatus,
      pricingRevision,
      actorId: admin.id,
      actorName: admin.name || "Admin Bengkel",
      note,
    });
  } catch (error) {
    if (error instanceof InquiryError) return { error: error.message };
    return { error: databaseError(error) };
  }
  revalidatePath("/admin");
  revalidatePath("/admin/rfq");
  revalidatePath("/admin/rfq/" + id);
  return { message: "Status pesanan tersimpan." };
}

export async function settleRefund(id, _state, form) {
  const admin = await requireAdmin();
  try {
    await recordRefund({ id, amount: form.get("amount"), note: form.get("note"), actorId: admin.id });
  } catch (error) {
    return { error: databaseError(error) };
  }
  revalidatePath("/admin/rfq/" + id);
  revalidatePath("/admin/rekap");
  return { message: "Penyelesaian dana tercatat." };
}
