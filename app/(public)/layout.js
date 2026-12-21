import Link from "next/link";
import { consultation, products, profile } from "@/lib/catalog";
import { CartProvider } from "@/components/cart";
import { Brand, SiteNav } from "@/components/site-nav";

export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }) {
  const [company, catalogItems] = await Promise.all([profile(), products()]);
  const name = "GRATING SEJAHTERA";
  const address = company?.address && company.address !== "Sidoarjo, Jawa Timur" ? company.address : "Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.";
  const wa = consultation("", company?.whatsapp_number || "6289687214715");
  return <CartProvider>
    <div className="public-shell">
      <SiteNav name={name} products={catalogItems} />
      <main id="main" className="public-main">{children}</main>
      <footer className="footer">
        <div className="frame footer-main">
          <div className="footer-brand">
            <Brand name={name} />
            <p>{address}</p>
            <p className="footer-meta">Jam operasional: 08.00 – 16.00 · WhatsApp: {wa ? <a className="text-link" href={wa} target="_blank" rel="noreferrer">089687214715</a> : "089687214715"}</p>
          </div>
          <nav className="footer-links" aria-label="Navigasi footer">
            <div><h2>Katalog</h2><Link href="/katalog">Semua katalog</Link><Link href="/katalog?jenis=produk">Produk</Link><Link href="/katalog?jenis=jasa">Jasa</Link></div>
            <div><h2>Bengkel</h2><Link href="/profil">Profil usaha</Link><Link href="/portofolio">Portofolio</Link><Link href="/kontak">Kontak</Link></div>
          </nav>
        </div>
        <div className="frame footer-bottom"><span>© {new Date().getFullYear()} {name}</span><Link href="/admin">Masuk admin</Link></div>
      </footer>
    </div>
  </CartProvider>;
}
