"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ImageOff, Search, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { isIllustratedProductPhoto, price, productPhotoAlt, stockLabels, surfaceLabels } from "@/lib/format";
import { useCart } from "./cart";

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
    <div className="product-image"><Photo source={product.image_url} alt={productPhotoAlt(product)} /></div>
    <div className="product-info">
      <h3><Link className="product-link" href={href}>{product.name}</Link></h3>
      {isIllustratedProductPhoto(product.image_url) && <p className="demo-note">Ilustrasi produk.</p>}
      <dl className="catalog-facts">
        <div><dt>Kategori</dt><dd>{product.category}</dd></div>
        {product.surface && <div><dt>Permukaan</dt><dd>{surfaceLabels[product.surface]}</dd></div>}
        {product.dimensions && <div><dt>Dimensi</dt><dd>{product.dimensions}</dd></div>}
        {product.finishing && <div><dt>Finishing</dt><dd>{product.finishing}</dd></div>}
      </dl>
      <div className="product-meta"><strong className="product-price">{price(product)}</strong><span className={"stock " + product.stock_status.toLowerCase()}>{stockLabels[product.stock_status]}</span></div>
    </div>
  </article>;
}

export function Catalog({ entries, categories }) {
  const params = useSearchParams();
  const selected = params.get("kategori");
  const category = categories.some(({ id }) => String(id) === selected) ? selected : "";
  const [query, setQuery] = useState("");
  const [surface, setSurface] = useState("");
  const term = query.trim().toLocaleLowerCase("id");
  const results = entries.filter((item) =>
    (!category || String(item.category_id) === category) && (!surface || item.surface === surface) &&
    [item.name, item.category, item.description, item.dimensions, item.finishing, surfaceLabels[item.surface]].join(" ").toLocaleLowerCase("id").includes(term)
  );
  const featured = results.filter(isGalvanizedGrating);
  const other = results.filter((item) => !isGalvanizedGrating(item));
  function setCategory(value) {
    const next = new URL(window.location.href);
    if (value) next.searchParams.set("kategori", value);
    else next.searchParams.delete("kategori");
    window.history.replaceState(null, "", next);
  }
  const reset = () => { setQuery(""); setCategory(""); setSurface(""); };

  return <>
    <div className="catalog-toolbar" id="filter-produk">
      <div className="filters">
        <label className="search-field"><Search size={19} /><span className="sr-only">Cari produk</span><input type="search" placeholder="Cari produk atau spesifikasi" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <label>Kategori<select value={category} onChange={(event) => setCategory(event.target.value)}>
          <option value="">Semua kategori</option>
          {categories.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select></label>
        <label>Permukaan<select value={surface} onChange={(event) => setSurface(event.target.value)}>
          <option value="">Semua tipe</option>
          {Object.entries(surfaceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
      </div>
      <div className="catalog-results">
        <p className="result-count" aria-live="polite">{results.length} hasil katalog</p>
        {(query || category || surface) && <button className="text-link" type="button" onClick={reset}>Hapus filter</button>}
      </div>
    </div>
    {featured.length > 0 && <section className="catalog-section" aria-labelledby="featured-grating">
      <h2 id="featured-grating">Steel Grating Galvanis</h2>
      <div className="product-grid">{featured.map((entry) => <ProductCard key={entry.id} product={entry} />)}</div>
    </section>}
    {other.length > 0 && <section className="catalog-section" aria-labelledby="other-catalog-items">
      <h2 id="other-catalog-items">Produk dan jasa lainnya</h2>
      <div className="product-grid">{other.map((entry) => <ProductCard key={entry.id} product={entry} />)}</div>
    </section>}
    {!results.length &&
      <div className="panel empty"><h2>Produk belum ditemukan</h2><p>Coba kata kunci lain atau hapus pilihan filter.</p><button className="button secondary" onClick={reset}>Atur ulang filter</button></div>}
  </>;
}

function isGalvanizedGrating({ name, category, finishing, surface }) {
  const label = `${name} ${category}`;
  return (surface || /\bgrating\b/i.test(label)) && /galvani[sz]/i.test(`${label} ${finishing ?? ""}`);
}

export function AddToCart({ product }) {
  const { add, ready } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  if (product.stock_status === "HABIS") return <p className="notice">Produk ini sedang habis.</p>;
  return <>
    <form className="add-form" onSubmit={(event) => {
      event.preventDefault();
      add(product.id, Number(quantity));
      setAdded(true);
    }}>
      <label>Jumlah<input type="number" min="1" max="99999" required disabled={!ready} value={quantity} onChange={(event) => { setQuantity(event.target.value); setAdded(false); }} /></label>
      <button className="button primary" disabled={!ready}><ShoppingBag size={18} /> Tambah ke keranjang</button>
    </form>
    {added && <p className="notice" role="status">Item ditambahkan. <Link className="text-link" href="/keranjang">Lihat keranjang</Link></p>}
  </>;
}
