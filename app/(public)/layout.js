import "@fontsource-variable/inter";
import "@fontsource/barlow-condensed/latin-700.css";
import "./public.css";
import "./commerce.css";
import { publicBrand, publicBusiness } from "@/lib/business";
import Link from "next/link";
import { consultation, products, profile } from "@/lib/catalog";
import { CartProvider } from "@/components/cart";
import { Brand, SiteNav } from "@/components/site-nav";

export const dynamic = "force-dynamic";

export const metadata = {
  title: { default: publicBrand, template: `%s | ${publicBrand}` },
  openGraph: { type: "website", locale: "id_ID", siteName: publicBrand, images: ["/images/hero.webp"] },
};

export default async function PublicLayout({ children }) {
  const [company, catalogItems] = await Promise.all([profile(), products()]);
  const { name, address, hours, displayPhone } = publicBusiness(company);
  const wa = consultation("", company?.whatsapp_number);
  const cartProducts = catalogItems.map(({ id, name, unit, base_price, price_type, image_url, stock_status }) =>
    ({ id, name, unit, base_price, price_type, image_url, stock_status }));
  return <CartProvider>
    <div className="public-shell">
      <a className="skip-public" href="#main">Langsung ke konten</a>
      <SiteNav name={name} hours={hours} products={cartProducts} />
      <main id="main" className="public-main">{children}</main>
      <footer className="footer">
        <div className="frame footer-main">
          <div className="footer-brand">
            <Brand name={name} />
            <p>{address}</p>
            <p className="footer-meta">Jam operasional: {hours} · WhatsApp: {wa ? <a className="text-link" href={wa} target="_blank" rel="noreferrer">{displayPhone}</a> : displayPhone}</p>
          </div>
          <nav className="footer-links" aria-label="Navigasi footer">
            <div><h2>Katalog</h2><Link href="/katalog">Semua katalog</Link><Link href="/katalog?jenis=produk">Produk</Link><Link href="/katalog?jenis=jasa">Jasa</Link></div>
            <div><h2>Bengkel</h2><Link href="/profil">Profil usaha</Link><Link href="/portofolio">Portofolio</Link><Link href="/kontak">Kontak</Link></div>
          </nav>
        </div>
        <div className="frame footer-bottom"><span>© {new Date().getFullYear()} {name}</span></div>
      </footer>
    </div>
  </CartProvider>;
}
