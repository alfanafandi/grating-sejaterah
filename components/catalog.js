"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ImageOff, Search, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { price, productPhotoAlt, stockLabels, surfaceLabels } from "@/lib/format";
import { matchesCatalog } from "@/lib/catalog-search";
import { CartNotice, useCart } from "./cart";
import { CustomSelect } from "./custom-select";
import { QuantityStepper } from "./quantity-stepper";

const photoWidths = {
  "/images/catalog-grating.webp": 720,
  "/images/drainage-installation.webp": 960,
  "/images/grating-workshop.webp": 720,
  "/images/hero.webp": 880,
  "/images/plain.webp": 720,
  "/images/platform-walkway.webp": 960,
  "/images/serrated.webp": 720,
  "/images/stair.webp": 720,
};

const catalogPhotoSizes = "(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc(50vw - 27px), (max-width: 1050px) calc((100vw - 104px) / 3), min(425px, calc((100vw - 156px) / 3))";

export function Photo({ source, alt, className = "", priority = false, sizes = catalogPhotoSizes }) {
  const [failedSource, setFailedSource] = useState(null);
  let srcSet;
  if (Object.hasOwn(photoWidths, source)) {
    const variant = source.replace("/images/", "/images/responsive/").replace(".webp", "");
    srcSet = `${variant}-320.webp 320w, ${variant}-480.webp 480w, ${source} ${photoWidths[source]}w`;
  }

  return source && failedSource !== source ?
    <img className={className} src={source} srcSet={srcSet} sizes={srcSet ? sizes : undefined} alt={alt}
      loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async"
      onError={() => setFailedSource(source)} /> :
    <div className={"image-placeholder " + className}><ImageOff size={34} aria-label="Foto belum tersedia" /></div>;
}

export function ProductCard({ product }) {
  const href = "/katalog/" + product.id;
  return <article className="product-card catalog-card">
    <div className="product-image">
      <Photo source={product.image_url} alt={productPhotoAlt(product)} />
    </div>
    <div className="product-info">
      <h3><Link className="product-link" href={href}>{product.name}</Link></h3>
      <dl className="catalog-facts">
        {product.surface && <div><dt>Permukaan</dt><dd>{surfaceLabels[product.surface]}</dd></div>}
        {product.dimensions && <div><dt>Dimensi</dt><dd>{product.dimensions}</dd></div>}
        {product.bearing_bar && <div><dt>Bearing bar</dt><dd>{product.bearing_bar}</dd></div>}
        {product.finishing && <div><dt>Finishing</dt><dd>{product.finishing}</dd></div>}
      </dl>
      <div className="product-meta">
        <div className="catalog-price-stack">
          <strong className="product-price">{price(product)}</strong>
          <span className="catalog-stock-text">{stockLabels[product.stock_status]}</span>
        </div>
        <span className="catalog-card-cta" aria-hidden="true">Detail <ArrowRight size={15} /></span>
      </div>
    </div>
  </article>;
}

export function Catalog({ entries, categories, header = null, footer = null }) {
  const params = useSearchParams();
  const selectedType = (params.get("jenis") || "").toUpperCase();
  const selectedCategory = params.get("kategori");
  const type = selectedType === "PRODUK" || selectedType === "JASA" ? selectedType : "";
  const category = !type && categories.some(({ id }) => String(id) === selectedCategory) ? selectedCategory : "";
  const [query, setQuery] = useState("");
  const [surface, setSurface] = useState("");
  const results = entries.filter((item) =>
    (!type || item.type === type) && (!category || String(item.category_id) === category) && (!surface || item.surface === surface) &&
    matchesCatalog(item, query)
  );
  const productItems = results.filter((item) => item.type !== "JASA");
  const serviceItems = results.filter((item) => item.type === "JASA");
  function setType(value) {
    const next = new URL(window.location.href);
    next.searchParams.delete("kategori");
    if (value) next.searchParams.set("jenis", value.toLowerCase());
    else next.searchParams.delete("jenis");
    window.history.replaceState(null, "", next);
    if (value === "JASA") setSurface("");
  }
  const reset = () => { setQuery(""); setType(""); setSurface(""); };

  return <>
    <section className="portfolio-intro catalog-intro">
      <div className="frame">
        {header}
        <div className="catalog-toolbar" id="filter-produk">
          <div className="filters">
            <label className="search-field"><Search size={18} aria-hidden="true" /><span className="sr-only">Cari produk atau jasa</span><input type="search" placeholder="Cari nama atau ukuran" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
            <CustomSelect label="Kategori" hideLabel value={type} onChange={setType} options={[["", "Kategori"], ["PRODUK", "Produk"], ["JASA", "Jasa"]]} />
            <CustomSelect label="Tipe permukaan" hideLabel value={surface} onChange={setSurface} disabled={type === "JASA"} options={[["", "Permukaan"], ...Object.entries(surfaceLabels)]} />
          </div>
        </div>
      </div>
    </section>
    <section className="frame catalog-page">
      {(query || type || category || surface) && <div className="catalog-results">
        <button className="text-link" type="button" onClick={reset}>Hapus filter</button>
      </div>}
      {productItems.length > 0 && <section className="catalog-section" aria-labelledby="catalog-products">
        <h2 id="catalog-products">Produk <span className="section-count">{productItems.length} item</span></h2>
        <div className="product-grid">{productItems.map((entry) => <ProductCard key={entry.id} product={entry} />)}</div>
      </section>}
      {serviceItems.length > 0 && <section className="catalog-section" aria-labelledby="catalog-services">
        <h2 id="catalog-services">Jasa <span className="section-count">{serviceItems.length} item</span></h2>
        <div className="product-grid">{serviceItems.map((entry) => <ProductCard key={entry.id} product={entry} />)}</div>
      </section>}
      {!results.length &&
        <div className="panel empty"><h2>Item belum ditemukan</h2><p>Coba kata kunci lain atau hapus pilihan filter.</p><button className="button secondary" onClick={reset}>Atur ulang filter</button></div>}
      {footer}
    </section>
  </>;
}

function triggerCartBump(target) {
  target.classList.remove("is-bumping");
  void target.offsetWidth;
  target.classList.add("is-bumping");
  window.clearTimeout(target._bumpTimer);
  target._bumpTimer = window.setTimeout(() => target.classList.remove("is-bumping"), 680);
}

function flyToCart(originElement, imageUrl) {
  const target = document.querySelector("[data-cart-target]");
  if (!target) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    triggerCartBump(target);
    return;
  }

  const startRect = originElement.getBoundingClientRect();
  const iconRect = (target.querySelector("svg") || target).getBoundingClientRect();

  const size = 44;
  const startX = startRect.left + startRect.width / 2 - size / 2;
  const startY = startRect.top + startRect.height / 2 - size / 2;
  const endX = iconRect.left + iconRect.width / 2 - size / 2;
  const endY = iconRect.top + iconRect.height / 2 - size / 2;

  const dx = endX - startX;
  const dy = endY - startY;
  const distance = Math.hypot(dx, dy);
  const arcLift = Math.min(160, Math.max(58, distance * 0.26));
  const controlX = dx * 0.45 + (dx >= 0 ? -24 : 24);
  const controlY = Math.min(0, dy) - arcLift;
  const tiltSign = dx >= 0 ? 1 : -1;

  const flyer = imageUrl ? document.createElement("img") : document.createElement("span");
  flyer.className = "fly-to-cart";
  flyer.setAttribute("aria-hidden", "true");
  if (imageUrl) flyer.src = imageUrl;
  else flyer.textContent = "+1";
  Object.assign(flyer.style, {
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    borderRadius: "50%",
    fontSize: "0.8125rem",
    fontWeight: "700",
    willChange: "transform, opacity",
  });
  document.body.appendChild(flyer);

  originElement.animate([
    { transform: "scale(1)" },
    { transform: "scale(0.95)", offset: 0.35 },
    { transform: "scale(1)" },
  ], { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });

  const steps = 28;
  const keyframes = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const easedT = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const inv = 1 - easedT;
    const x = 2 * inv * easedT * controlX + easedT * easedT * dx;
    const y = 2 * inv * easedT * controlY + easedT * easedT * dy;
    const scale = t < 0.16
      ? 0.52 + (t / 0.16) * 0.62
      : 1.14 - Math.pow((t - 0.16) / 0.84, 1.25) * 0.9;
    const rotate = Math.sin(easedT * Math.PI) * 18 * tiltSign;
    const opacity = t < 0.1
      ? t / 0.1
      : t > 0.82
        ? Math.max(0, 1 - (t - 0.82) / 0.18)
        : 1;
    keyframes.push({
      offset: t,
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(1)}deg)`,
      opacity: Number(opacity.toFixed(3)),
    });
  }

  const duration = Math.min(760, Math.max(540, distance * 0.68));
  const animation = flyer.animate(keyframes, {
    duration,
    easing: "linear",
    fill: "forwards",
  });

  window.setTimeout(() => triggerCartBump(target), Math.round(duration * 0.84));
  animation.onfinish = () => flyer.remove();
  animation.oncancel = () => flyer.remove();
}

export function AddToCart({ product }) {
  const [error, setError] = useState("");
  const { add, ready } = useCart();
  const [quantity, setQuantity] = useState(1);

  if (product.stock_status === "HABIS") return <p className="notice">Produk ini sedang habis.</p>;
  return <>
    <form className="add-form" onSubmit={(event) => {
      event.preventDefault();
      const problem = add(product.id, quantity);
      setError(problem || "");
      if (problem) return;
      const button = event.currentTarget.querySelector("button[type='submit'], button:not([type])");
      if (button) flyToCart(button, product.image_url);
    }}>
      <QuantityStepper
        value={quantity}
        name={product.name}
        disabled={!ready}
        className="qty-stepper-lg"
        onChange={setQuantity}
      />
      <button className="button primary" disabled={!ready}><ShoppingBag size={18} /> Tambah ke keranjang</button>
    </form>
    {error && <p className="form-error" role="alert">{error} <Link href="/keranjang">Periksa keranjang</Link></p>}
    <CartNotice />
  </>;
}
