import { orderStatuses } from "./order-status.js";
import { publicBrand } from "./business.js";

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
const plainRp = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const dates = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" });
const longDates = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const dateTimes = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export const money = (value) => rupiah.format(value);
export const plainMoney = (value) => plainRp.format(Number(value || 0));
export const date = (value) => value ? dates.format(new Date(value)) : "—";
export const longDate = (value) => value ? longDates.format(new Date(value)) : "—";
export const dateTime = (value) => value ? dateTimes.format(new Date(value)) + " WIB" : "—";
export const stockLabels = { TERSEDIA: "Tersedia", PRE_ORDER: "Pre-order", HABIS: "Habis" };
export const surfaceLabels = { PLAIN: "Polos (plain)", SERRATED: "Bergerigi (serrated)" };
export const isIllustratedProductPhoto = (source) => source === "/images/plain.webp" || source === "/images/stair.webp";
export const statuses = orderStatuses;
export const price = (product) => product.price_type === "TETAP" ? money(product.base_price) + " / " + product.unit : "Harga by WhatsApp";

export function normalizeWhatsappNumber(value) {
  const clean = value.replace(/[\s()-]/g, "");
  return /^\+?[0-9]{8,15}$/.test(clean) ? clean : null;
}

export function normalizeEmail(value) {
  const clean = String(value || "").trim().toLowerCase();
  if (!clean || clean.length > 150 || clean.includes("..")) return null;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(clean) ? clean : null;
}

export function truncateText(value, max = 155) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max - 1);
  const boundary = sliced.lastIndexOf(" ");
  return (boundary > max * 0.6 ? sliced.slice(0, boundary) : sliced) + "…";
}

export function productPhotoAlt(product) {
  const parts = [product?.name];
  if (product?.finishing) parts.push(`finishing ${product.finishing.toLowerCase()}`);
  else parts.push("steel grating galvanis");
  if (product?.category) parts.push(`untuk ${product.category.toLowerCase()}`);
  return parts.filter(Boolean).join(", ");
}

export function projectPhotoAlt(project) {
  const title = project?.project_title || "proyek steel grating galvanis";
  const suffix = /grating/i.test(title) ? "" : " steel grating galvanis";
  const location = project?.location ? ` di ${project.location}` : "";
  return `Dokumentasi proyek ${title}${suffix}${location} oleh ${publicBrand}`;
}
