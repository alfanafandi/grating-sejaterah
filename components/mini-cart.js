"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { price } from "@/lib/format";
import { maxQuantity } from "@/lib/cart-state";
import { CartNotice, useCart } from "./cart";
import { Photo } from "./catalog";

export function MiniCart({ products = [], onNavigate }) {
  const pathname = usePathname();
  const { items, ready, update, remove } = useCart();
  const [open, setOpen] = useState(false);
  const closeTimer = useRef(null);
  const hidePopover = pathname === "/keranjang" || pathname === "/checkout";

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  function openMenu() {
    if (hidePopover) return;
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  }

  function scheduleClose() {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 160);
  }

  function closeNow() {
    window.clearTimeout(closeTimer.current);
    setOpen(false);
  }

  const entries = items.map((item) => ({
    ...item,
    product: products.find((product) => product.id === item.productId),
  }));
  const showPopover = open && !hidePopover && ready && entries.length > 0;

  return <div
    className={"mini-cart-wrap" + (showPopover ? " is-open" : "")}
    onMouseEnter={openMenu}
    onMouseLeave={scheduleClose}
    onKeyDown={(event) => {
      if (event.key === "Escape") closeNow();
    }}
  >
    <Link
      href="/keranjang"
      className="cart-link"
      data-cart-target=""
      aria-label={"Keranjang, " + items.length + " item"}
      aria-expanded={showPopover}
      onClick={() => { closeNow(); onNavigate?.(); }}
    >
      <ShoppingBag size={20} strokeWidth={1.9} aria-hidden="true" />
      <span className="cart-count">{items.length}</span>
    </Link>

    {showPopover && <div className="mini-cart-popover" role="region" aria-label="Ringkasan cepat keranjang">
      <div className="mini-cart-head">
        <strong>Keranjang</strong>
        <span>{entries.length} item</span>
      </div>
      <CartNotice />
      <ul className="mini-cart-list">
        {entries.map(({ productId, product, quantity }) => {
          const label = product?.name || "Produk tidak tersedia";
          return <li key={productId} className="mini-cart-item">
            <Photo className="mini-cart-photo" source={product?.image_url} alt={label} sizes="48px" />
            <div className="mini-cart-info">
              <div className="mini-cart-title-row">
                {product ? <Link href={"/katalog/" + product.id} onClick={closeNow}>{label}</Link> : <span>{label}</span>}
                <button
                  type="button"
                  className="mini-cart-remove"
                  aria-label={"Hapus " + label}
                  onClick={() => remove(productId)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <div className="mini-cart-meta">
                <span className="mini-cart-price">{product ? price(product) : "Tidak tersedia"}</span>
                <div className="mini-qty" role="group" aria-label={"Jumlah " + label}>
                  <button
                    type="button"
                    aria-label={"Kurangi jumlah " + label}
                    disabled={quantity <= 1}
                    onClick={() => update(productId, { quantity: Math.max(1, quantity - 1) })}
                  >
                    <Minus size={12} aria-hidden="true" />
                  </button>
                  <span title={quantity === maxQuantity ? "Jumlah maksimum per produk" : undefined}>{quantity}</span>
                  <button
                    type="button"
                    aria-label={"Tambah jumlah " + label}
                    disabled={quantity >= maxQuantity}
                    onClick={() => update(productId, { quantity: quantity + 1 })}
                  >
                    <Plus size={12} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </li>;
        })}
      </ul>
    </div>}
  </div>;
}
