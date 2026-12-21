import { MessageCircle } from "lucide-react";
import { Catalog } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { categories, consultation, products, profile } from "@/lib/catalog";

export const metadata = {
  title: "Katalog Steel Grating Galvanis & Jasa Fabrikasi",
  description: "Daftar produk steel grating galvanis polos, bergerigi, anak tangga, dan jasa fabrikasi besi beserta spesifikasi dimensi, bearing bar, dan finishing.",
};

export default async function CatalogPage() {
  const [entries, groups, company] = await Promise.all([products(), categories(), profile()]);
  const wa = consultation("pesanan custom (bentuk, ukuran, atau desain khusus)", company?.whatsapp_number);
  return <Catalog
    entries={entries}
    categories={groups}
    header={<>
      <Breadcrumbs current="Katalog" />
      <div className="page-heading">
        <h1>Katalog produk &amp; jasa</h1>
        <p>Steel grating galvanis dan layanan fabrikasi besi sesuai kebutuhan proyek Anda.</p>
      </div>
    </>}
    footer={wa ? <aside className="sheet-contact catalog-custom-banner" aria-labelledby="custom-order-heading">
      <div className="sheet-contact-copy">
        <h2 id="custom-order-heading">Punya desain, bentuk, atau ukuran custom?</h2>
        <p>Diskusikan gambar kerja dan spesifikasi khusus langsung dengan tim kami.</p>
      </div>
      <a className="button secondary sheet-contact-cta" href={wa} target="_blank" rel="noreferrer">
        <MessageCircle size={17} aria-hidden="true" /> Konsultasi via WhatsApp
      </a>
    </aside> : null}
  />;
}
