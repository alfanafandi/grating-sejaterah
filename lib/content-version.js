import { createHash } from "node:crypto";

export const contentColumns = {
  produk: [
    "category_id", "type", "surface", "price_type", "base_price", "name", "description",
    "dimensions", "bearing_bar", "pitch", "finishing", "unit", "stock_status", "is_active", "image_url",
  ],
  portofolio: [
    "project_title", "client_name", "location", "completion_date", "description", "is_published", "image_url",
  ],
};

export function contentVersion(section, entry) {
  const snapshot = [section, entry.id, ...contentColumns[section].map(column => entry[column])];
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}
