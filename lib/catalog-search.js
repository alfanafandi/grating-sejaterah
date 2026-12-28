import { surfaceLabels } from "./format.js";

export function normalizeSearch(value) {
  return value.toLocaleLowerCase("id")
    .replace(/×/g, "x")
    .replace(/(\d)\s*(?:mm|milimeter)(?=\b|x\s*\d)/g, "$1")
    .replace(/(\d)\s*(cm|m)(?=\b|x\s*\d)/g, "$1$2")
    .replace(/(\d(?:cm|m)?)\s*x\s*(?=\d)/g, "$1x")
    .replace(/\s+/g, " ").trim();
}

export function matchesCatalog(item, query) {
  const term = normalizeSearch(query);
  if (!term) return true;
  const fields = [item.name, item.type === "JASA" ? "jasa" : "produk", item.category,
    item.description, item.dimensions, item.finishing, surfaceLabels[item.surface],
    item.bearing_bar && "bearing bar " + item.bearing_bar, item.pitch && "pitch " + item.pitch];
  return normalizeSearch(fields.filter(Boolean).join(" ")).includes(term);
}
