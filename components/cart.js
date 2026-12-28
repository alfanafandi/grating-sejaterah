"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { addItem, restoreCart, updateItem } from "@/lib/cart-state";

const Cart = createContext(null);
const storageKey = "grating-cart-v1";

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [discarded, setDiscarded] = useState(false);
  const current = useRef([]);

  useEffect(() => {
    try {
      const saved = restoreCart(sessionStorage.getItem(storageKey));
      current.current = saved.items;
      setItems(saved.items);
      setDiscarded(saved.discarded);
    } catch {
      setStorageFailed(true);
    }
    setReady(true);
  }, []);

  function save(next) {
    current.current = next;
    setItems(next);
    setDiscarded(false);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setStorageFailed(true);
    }
  }

  function add(productId, quantity) {
    const result = addItem(current.current, productId, quantity);
    if (!result.error) save(result.items);
    return result.error;
  }

  function update(productId, changes) {
    save(updateItem(current.current, productId, changes));
  }

  function remove(productId) {
    save(current.current.filter((item) => item.productId !== productId));
  }

  return <Cart.Provider value={{ items, ready, add, update, remove, clear: () => save([]), storageFailed, discarded }}>
    {children}
  </Cart.Provider>;
}

export const useCart = () => useContext(Cart);

export function CartNotice() {
  const { storageFailed, discarded } = useCart();
  if (!storageFailed && !discarded) return null;
  return <div role="status" className="notice">
    {discarded && <p>Sebagian data keranjang tidak valid atau melebihi batas. Periksa kembali daftar item.</p>}
    {storageFailed && <p>Penyimpanan tab bermasalah. Jangan muat ulang halaman agar isi keranjang tetap tersedia.</p>}
  </div>;
}
