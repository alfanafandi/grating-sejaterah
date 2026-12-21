import { one, rows } from "./db.mjs";

export const profile = () => one("SELECT * FROM company_profiles WHERE id = 1");
export const categories = (type = null) => type === "PRODUK" || type === "JASA"
  ? rows("SELECT * FROM categories WHERE type = ? ORDER BY name", [type])
  : rows("SELECT * FROM categories ORDER BY type, name");

const catalogSql = "SELECT p.*, c.name AS category, c.type AS category_type FROM products p JOIN categories c ON c.id = p.category_id";
export const products = (admin = false) => rows(catalogSql + (admin ? "" : " WHERE p.is_active = TRUE") + " ORDER BY p.id");
export const product = (id, admin = false) => one(catalogSql + " WHERE p.id = ?" + (admin ? "" : " AND p.is_active = TRUE"), [id]);

const galvanizedPriority = "CASE WHEN LOWER(CONCAT_WS(' ', project_title, description)) LIKE '%grating%' AND LOWER(CONCAT_WS(' ', project_title, description)) LIKE '%galvanis%' THEN 0 WHEN LOWER(CONCAT_WS(' ', project_title, description)) LIKE '%grating%' THEN 1 ELSE 2 END";

export const projects = (admin = false) => rows(
  "SELECT * FROM portfolios" + (admin ? "" : " WHERE is_published = TRUE") + ` ORDER BY ${galvanizedPriority}, completion_date DESC, id DESC`,
);
export const project = (id, admin = false) => one(
  "SELECT * FROM portfolios WHERE id = ?" + (admin ? "" : " AND is_published = TRUE"), [id],
);

export function consultation(name = "", publishedPhone = "") {
  const phone = publishedPhone || process.env.SALES_WHATSAPP || "";
  if (!/^[1-9][0-9]{7,14}$/.test(phone) && process.env.DEMO_MODE !== "1") return null;
  const message = "Halo UD Grating Sejahterah, saya ingin konsultasi kebutuhan fabrikasi dan ukuran custom" + (name ? " untuk " + name : "") + ".";
  return "https://wa.me/" + (/^[1-9][0-9]{7,14}$/.test(phone) ? phone : "") + "?text=" + encodeURIComponent(message);
}
