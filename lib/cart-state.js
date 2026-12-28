export const maxQuantity = 99999;
const maxTypes = 30;

function validItem(item) {
  return Number.isInteger(item?.productId) && item.productId > 0 && item.productId <= 4294967295 &&
    Number.isInteger(item.quantity) && item.quantity > 0 && item.quantity <= maxQuantity &&
    (item.notes === undefined || (typeof item.notes === "string" && item.notes.length <= 250));
}

export function restoreCart(raw) {
  if (raw === null) return { items: [], discarded: false };
  let saved;
  try {
    saved = JSON.parse(raw);
  } catch {
    return { items: [], discarded: true };
  }
  if (!Array.isArray(saved)) return { items: [], discarded: true };
  const items = [];
  const ids = new Set();
  for (const item of saved) {
    if (items.length === maxTypes) break;
    if (!validItem(item) || ids.has(item.productId)) continue;
    ids.add(item.productId);
    items.push({ productId: item.productId, quantity: item.quantity, notes: item.notes ?? "" });
  }
  return { items, discarded: items.length !== saved.length };
}

export function addItem(items, productId, quantity) {
  const existing = items.find((item) => item.productId === productId);
  if (!existing && items.length >= maxTypes) {
    return { items, error: "Keranjang maksimal 30 jenis. Hapus satu jenis sebelum menambah produk baru." };
  }
  if (!validItem({ productId, quantity }) || (existing?.quantity ?? 0) + quantity > maxQuantity) {
    return { items, error: "Jumlah per produk harus 1–99.999 unit. Di keranjang sudah ada " + (existing?.quantity ?? 0) + " unit." };
  }
  return { items: existing
    ? items.map((item) => item === existing ? { ...item, quantity: item.quantity + quantity } : item)
    : [...items, { productId, quantity, notes: "" }] };
}

export function updateItem(items, productId, changes) {
  return items.map((item) => {
    if (item.productId !== productId) return item;
    const next = { ...item, ...changes, productId };
    return validItem(next) ? next : item;
  });
}

const attemptKey = "grating-rfq-attempt";
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export function createAttempts(storage, newKey) {
  const pending = new Map();
  let cleared = false;
  return {
    get(hash) {
      let key = pending.get(hash);
      if (!key && !cleared) {
        try {
          const saved = JSON.parse(storage().getItem(attemptKey));
          if (saved?.hash === hash && typeof saved.key === "string" && uuid.test(saved.key)) key = saved.key;
        } catch {
          // A blocked or corrupt session must not prevent submission.
        }
      }
      key ??= newKey();
      pending.set(hash, key);
      try {
        storage().setItem(attemptKey, JSON.stringify({ hash, key }));
        return { key, persisted: true };
      } catch {
        return { key, persisted: false };
      }
    },
    clear() {
      pending.clear();
      cleared = true;
      try {
        storage().removeItem(attemptKey);
      } catch {
        // Ignore stale storage after a confirmed submission.
      }
    },
  };
}
