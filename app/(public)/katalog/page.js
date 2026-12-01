import { Catalog, Photo } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { categories, products } from "@/lib/catalog";

export const metadata = { title: "Katalog" };

export default async function CatalogPage() {
  const [entries, groups] = await Promise.all([products(), categories()]);
  return <>
    <div className="catalog-banner">
      <div className="frame catalog-banner-grid">
        <Photo source="/images/catalog-grating.webp" alt="Detail permukaan panel grating" sizes="(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc(57vw - 18px), (max-width: 1050px) calc(57vw - 34px), min(755px, calc(57vw - 64px))" priority />
        <p>Pilih grating berdasarkan aplikasi, ukuran, dan finishing.</p>
      </div>
    </div>
    <section className="frame catalog-page">
      <Breadcrumbs current="Katalog" />
      <div className="catalog-heading">
        <h1>Katalog produk &amp; jasa</h1>
        {process.env.DEMO_MODE === "1" && <p className="demo-note">Spesifikasi dan harga contoh untuk demo.</p>}
      </div>
      <Catalog entries={entries} categories={groups} />
    </section>
  </>;
}
