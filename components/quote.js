"use client";

import Link from "next/link";
import { ArrowRight, Check, MessageCircle, ShoppingBag, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { money, normalizeEmail, normalizeWhatsappNumber, price } from "@/lib/format";
import { createAttempts } from "@/lib/cart-state";
import { CartNotice, useCart } from "./cart";
import { Photo } from "./catalog";
import { QuantityStepper } from "./quantity-stepper";

function fixedSubtotal(entries) {
  let cents = 0n;
  for (const { product, quantity } of entries) {
    const [whole, fraction = ""] = String(product.base_price).split(".");
    cents += (BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"))) * BigInt(quantity);
  }
  return money(`${cents / 100n}.${String(cents % 100n).padStart(2, "0")}`);
}

function Summary({ entries, children }) {
  const fixed = entries.filter(({ product }) => product?.price_type === "TETAP");
  const custom = entries.filter(({ product }) => product?.price_type === "CUSTOM");
  return <aside className="panel quote-summary">
    <h2>Ringkasan penawaran</h2>
    <ul>{entries.map(({ productId, product, quantity }) => <li key={productId}><span>{product?.name || "Produk tidak tersedia"}</span><strong>× {quantity}</strong></li>)}</ul>
    {fixed.length > 0 && <div className="quote-total"><span>Subtotal item harga tetap</span><strong>{fixedSubtotal(fixed)}</strong></div>}
    {custom.length > 0 && <p className="form-note">{fixed.length ? custom.length + " jenis item dihitung sesuai penawaran." : "Seluruh item dihitung sesuai penawaran."}</p>}
    {children}
  </aside>;
}

function EmptyCart() {
  return <div className="cart-empty">
    <CartNotice />
    <div className="cart-empty-lead">
      <ShoppingBag size={24} strokeWidth={1.75} aria-hidden="true" />
      <h2>Belum ada item di keranjang</h2>
    </div>
    <Link className="button primary" href="/katalog">Lihat katalog <ArrowRight size={17} aria-hidden="true" /></Link>
  </div>;
}

function useEntries(products) {
  const cart = useCart();
  const entries = cart.items.map((item) => ({ ...item, product: products.find((product) => product.id === item.productId) }));
  const blocked = entries.some(({ product }) => !product || product.stock_status === "HABIS");
  return { ...cart, entries, blocked };
}

export function CartPage({ products }) {
  const { entries, ready, blocked, remove, update } = useEntries(products);
  if (!ready) return <p className="notice">Memuat keranjang…</p>;
  if (!entries.length) return <EmptyCart />;

  return <div className="quote-grid cart-layout">
    <section className="cart-item-list" aria-label="Isi keranjang">
      <CartNotice />
      <div className="cart-list-head">
        <h2>Daftar item <span className="section-count">{entries.length} item</span></h2>
      </div>
      <p className="form-note">Maksimal 30 jenis dan 99.999 unit per jenis.</p>
      {entries.map(({ productId, product, quantity, notes }) => {
        const isService = product?.type === "JASA";
        return <article className="cart-card" key={productId}>
          <div className="cart-card-body">
            <Photo className="cart-photo" source={product?.image_url} alt={product?.name || ""} sizes="(max-width: 500px) 64px, 80px" />
            <div className="cart-item-main">
              {product && <span className="cart-item-kicker">{isService ? "Jasa" : "Produk"}</span>}
              <h3>{product ? <Link href={"/katalog/" + product.id}>{product.name}</Link> : "Produk tidak tersedia"}</h3>
              <p className="cart-item-price">{product ? price(product) : "Keluarkan item untuk melanjutkan."}</p>
              {product?.stock_status === "HABIS" && <p className="form-error">Produk ini sedang habis.</p>}
            </div>
            <div className="cart-item-actions">
              <QuantityStepper value={quantity} name={product?.name || "produk"} onChange={(next) => update(productId, { quantity: next })} />
              <button type="button" className="cart-remove-btn" aria-label={"Hapus " + (product?.name || "produk")} onClick={() => remove(productId)}>
                <Trash2 size={16} aria-hidden="true" /> <span>Hapus</span>
              </button>
            </div>
          </div>
          <label className="cart-note-field">
            <span className="sr-only">Catatan item</span>
            <input type="text" placeholder="Catatan opsional — ukuran custom, finishing, atau kebutuhan pengerjaan" maxLength={250} value={notes} onChange={(event) => update(productId, { notes: event.target.value })} />
          </label>
        </article>;
      })}
    </section>
    <Summary entries={entries}>
      {blocked ? <p className="form-error">Hapus item yang sudah tidak tersedia.</p> : <Link href="/checkout" className="button primary full">Lanjut ke penawaran <ArrowRight size={17} /></Link>}
    </Summary>
  </div>;
}

const attempts = createAttempts(() => sessionStorage, () => crypto.randomUUID());

async function keyFor(payload) {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  const hash = Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, "0")).join("");
  return attempts.get(hash);
}

export function Checkout({ products, demo }) {
  const { entries, items, ready, blocked, clear } = useEntries(products);
  const [error, setError] = useState(null);
  const [phoneError, setPhoneError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(false);
  const [temporaryKey, setTemporaryKey] = useState(false);
  const locked = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (locked.current || blocked) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const payload = { ...Object.fromEntries(fields), items };
    if (!normalizeWhatsappNumber(payload.customerPhone)) {
      setPhoneError("Masukkan nomor WhatsApp dengan 8–15 digit.");
      form.elements.customerPhone.focus();
      return;
    }
    if (!normalizeEmail(payload.customerEmail)) {
      setEmailError("Masukkan format email yang valid, misalnya nama@perusahaan.com.");
      form.elements.customerEmail.focus();
      return;
    }
    locked.current = true;
    setPending(true);
    setError(null);
    try {
      const { key, persisted } = await keyFor(payload);
      setTemporaryKey(!persisted);
      const response = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        setError({ ...data, productName: entries.find((entry) => entry.productId === data.productId)?.product?.name });
        return;
      }
      setResult(data);
      clear();
      attempts.clear();
      window.open(data.whatsappUrl, "_blank", "noopener,noreferrer");
    } catch {
      setError({ error: "Website belum bisa memastikan pengajuan tersimpan. Coba lagi dengan data yang sama." });
    } finally {
      setPending(false);
      locked.current = false;
    }
  }

  if (result) return <div className="panel empty quote-success" role="status">
    <span className="success-mark"><Check size={27} /></span>
    <h2>Permintaan #{result.id} tersimpan</h2>
    <p>Kirim draf pesan di WhatsApp untuk melanjutkan percakapan.</p>
    <a className="button primary" href={result.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Buka WhatsApp lagi</a>
    <Link className="text-link" href="/katalog">Kembali ke katalog</Link>
  </div>;
  if (!ready) return <p className="notice">Memuat keranjang…</p>;
  if (!entries.length) return <EmptyCart />;

  return <form className="quote-grid" onSubmit={submit}>
    <section className="panel form-panel">
      <h2>Kontak dan pengiriman</h2>
      <CartNotice />
      <p className="form-note">Kolom bertanda * wajib diisi.</p>
      <label>Nama lengkap atau perusahaan *<input name="customerName" autoComplete="name" required maxLength={100} /></label>
      <label>Nomor WhatsApp *
        <input name="customerPhone" type="tel" autoComplete="tel" required maxLength={30} placeholder="Contoh 081234567890"
          aria-invalid={phoneError ? true : undefined} aria-describedby={phoneError ? "checkout-phone-error" : undefined}
          onChange={() => setPhoneError("")} />
        {phoneError && <small className="field-error" id="checkout-phone-error" role="alert">{phoneError}</small>}
      </label>
      <label>Email *
        <input name="customerEmail" type="email" autoComplete="email" required maxLength={150} placeholder="Masukkan alamat email Anda"
          aria-invalid={emailError ? true : undefined} aria-describedby={emailError ? "checkout-email-error" : undefined}
          onChange={() => setEmailError("")}
          onBlur={(event) => {
            if (event.target.value.trim() && !normalizeEmail(event.target.value)) {
              setEmailError("Masukkan format email yang valid, misalnya nama@perusahaan.com.");
            }
          }} />
        {emailError && <small className="field-error" id="checkout-email-error" role="alert">{emailError}</small>}
      </label>
      <label>Alamat pengiriman *<textarea name="shippingAddress" autoComplete="street-address" required maxLength={255} rows={3} /></label>
      <label><span className="field-title">Catatan pengajuan <small>(opsional)</small></span><textarea name="notes" maxLength={500} rows={3} /></label>
      <p className="form-note">Informasi kontak digunakan untuk menindaklanjuti permintaan penawaran ini.</p>
    </section>
    <Summary entries={entries}>
      {demo && <p className="demo-note">Mode demo. Gunakan data uji. WhatsApp membuka draf contoh.</p>}
      {temporaryKey && <p className="notice" role="status">Jika perlu mencoba lagi, gunakan data yang sama tanpa memuat ulang halaman ini.</p>}
      {(error || blocked) && <p className="form-error" role="alert">{error?.productName && error.productName + " · "}{error?.error || "Perbarui item yang tidak tersedia."}</p>}
      <button className="button primary full" disabled={pending || blocked}>{pending ? "Menyimpan pengajuan…" : "Ajukan penawaran dan buka WhatsApp"}</button>
      <Link href="/keranjang" className="text-link">Kembali ke keranjang</Link>
    </Summary>
  </form>;
}
