const ALLOWED_TAGS = new Set([
  "p",
  "h2",
  "h3",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "br",
  "blockquote",
]);

export function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function plainTextToHtml(text) {
  const parts = String(text || "")
    .trim()
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`).join("");
}

export function looksLikeHtml(value) {
  return /<\/?(p|h2|h3|strong|b|em|i|u|ul|ol|li|br|blockquote|div)\b[^>]*>/i.test(String(value || ""));
}

export function normalizeToEditorHtml(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) return "";
  return looksLikeHtml(trimmed) ? sanitizeProfileHtml(trimmed) : plainTextToHtml(trimmed);
}

export function sanitizeProfileHtml(raw) {
  const input = String(raw || "").trim();
  if (!input) return "";

  if (!looksLikeHtml(input)) {
    return plainTextToHtml(input);
  }

  // Strip script/style blocks completely before filtering tags.
  let cleaned = input
    .replace(/<\s*(script|style|iframe|object|embed)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");

  // Convert <div> blocks from contentEditable into <p> tags.
  cleaned = cleaned
    .replace(/<\s*div\b[^>]*>/gi, "<p>")
    .replace(/<\s*\/\s*div\s*>/gi, "</p>")
    .replace(/<\s*h1\b[^>]*>/gi, "<h2>")
    .replace(/<\s*\/\s*h1\s*>/gi, "</h2>");

  // Keep only allowlisted tags and strip all attributes.
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9]+)(?:\s+[^>]*)?>/g, (match, tagName) => {
    const tag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return "";
    if (tag === "br") return "<br>";
    const isClosing = match.startsWith("</");
    return isClosing ? `</${tag}>` : `<${tag}>`;
  });

  // Remove empty non-br tags except keeping meaningful spacing minimal.
  const textOnly = cleaned.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").trim();
  if (!textOnly) return "";

  return cleaned.trim();
}
