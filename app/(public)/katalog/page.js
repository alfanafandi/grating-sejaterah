import Link from "next/link";
import { Catalog, Photo } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { categories, products } from "@/lib/catalog";

export const metadata = {
  title: "Katalog Steel Grating Galvanis & Jasa Fabrikasi",
  description: "Daftar produk steel grating galvanis polos, bergerigi, anak tangga, dan jasa fabrikasi besi beserta spesifikasi dimensi, bearing bar, dan finishing.",
};

const fabricationServices = [
  ["Jasa Las", "Pengelasan untuk menyambung komponen logam sesuai kebutuhan proyek."],
  ["Jasa Tekuk", "Penekukan plat pada garis dan sudut yang ditentukan dalam gambar kerja."],
  ["Jasa Bending", "Pembentukan logam mengikuti bentuk atau profil yang dibutuhkan proyek."],
  ["Jasa Potong", "Pemotongan plat sesuai ukuran dan bentuk komponen dalam gambar kerja."],
  ["Fabrikasi Lainnya", "Pengerjaan komponen logam sesuai spesifikasi proyek, termasuk layanan galvanisasi."],
];

export default async function CatalogPage() {
  const [entries, groups] = await Promise.all([products(), categories()]);
  return <>
    <div className="catalog-banner">
      <div className="frame catalog-banner-grid">
        <Photo source="/images/catalog-grating.webp" alt="Detail permukaan dan kisi panel steel grating galvanis" sizes="(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc(57vw - 18px), (max-width: 1050px) calc(57vw - 34px), min(755px, calc(57vw - 64px))" priority />
        <p>Steel grating galvanis untuk drainase, jalur pejalan kaki, dan platform kerja.</p>
      </div>
    </div>
    <section className="frame catalog-page">
      <Breadcrumbs current="Katalog" />
      <div className="catalog-heading">
        <h1>Katalog produk &amp; jasa</h1>
        {process.env.DEMO_MODE === "1" && <p className="demo-note">Spesifikasi dan harga contoh untuk demo.</p>}
      </div>
      <Catalog entries={entries} categories={groups} />
      <section className="catalog-section" aria-labelledby="fabrication-services">
        <h2 id="fabrication-services">Layanan fabrikasi pendukung</h2>
        <ul className="catalog-services">
          {fabricationServices.map(([name, description]) => <li key={name}>
            <h3>{name}</h3>
            <p>{description}</p>
          </li>)}
        </ul>
        <Link className="text-link" href="/kontak">Konsultasikan kebutuhan fabrikasi</Link>
      </section>
    </section>
  </>;
}
