// DECIMAL(15,2) fits exactly in integer hundredths below Number.MAX_SAFE_INTEGER.
export const MAX_CENTS = 999_999_999_999_999;

export function cents(value) {
  if (!["number", "string"].includes(typeof value)) return null;
  let input = String(value).trim();
  // A single dot followed by three digits is ambiguous. Require explicit decimals for grouped input.
  if (/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(input)) input = input.replaceAll(".", "");
  const match = /^(\d{1,13})(?:[.,](\d{1,2}))?$/.exec(input);
  return match ? Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0")) : null;
}

export function dimensionCents(value) {
  if (value === null || value === undefined || value === "") return null;
  const parsed = cents(value);
  if (parsed === null || parsed <= 0 || parsed > 99_999_999) return null;
  return parsed;
}

export function itemLineCents(item) {
  const price = cents(item?.unitPrice);
  const qty = Number(item?.quantity);
  if (price === null || !Number.isInteger(qty) || qty < 1 || qty > 99999) return null;

  let line = 0;
  if (item?.sizeMode === "CUSTOM" && item?.pricingMethod === "PER_M2") {
    const len = dimensionCents(item.customLength);
    const wid = dimensionCents(item.customWidth);
    if (!len || !wid) return null;
    line = Math.round((len * wid * qty * price) / 10000);
  } else {
    line = price * qty;
  }
  return line <= MAX_CENTS ? line : null;
}

export const amountHint = "Gunakan angka tanpa pemisah ribuan dan maksimal dua desimal, misalnya 12500,50.";

export function orderTotals(items, additionalFee = 0) {
  let subtotal = 0;
  const fee = cents(additionalFee);
  if (fee === null) return null;
  for (const item of items) {
    const line = itemLineCents(item);
    if (line === null) return null;
    subtotal += line;
    if (subtotal + fee > MAX_CENTS) return null;
  }
  const total = subtotal + fee;
  const dp = Math.round(total / 5);
  return { subtotal: subtotal / 100, additionalFee: fee / 100, total: total / 100, dp: dp / 100, remaining: (total - dp) / 100 };
}
