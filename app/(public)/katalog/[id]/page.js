import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle } from "lucide-react";
import Link from "next/link";
import { AddToCart, Photo } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { consultation, product, profile } from "@/lib/catalog";
import { price, productPhotoAlt, stockLabels, surfaceLabels, truncateText } from "@/lib/format";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const entry = /^\d+$/.test(id) ? await product(id) : null;
  if (!entry) return { title: "Produk tidak ditemukan" };
  return {
    title: entry.finishing ? `${entry.name} — ${entry.finishing}` : `${entry.name} — Steel Grating Galvanis`,
    description: truncateText(`${entry.name}${entry.category ? ` untuk ${entry.category.toLowerCase()}` : ""}. ${entry.description}${entry.dimensions ? ` Dimensi: ${entry.dimensions}.` : ""}${entry.finishing ? ` Finishing: ${entry.finishing}.` : ""}`),
  };
}

export default async function ProductDetail({ params }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const [entry, company] = await Promise.all([product(id), profile()]);
  if (!entry) notFound();
  const isService = entry.type === "JASA";
  const wa = consultation(entry.name, company?.whatsapp_number);
  const specs = [
    ["Kategori", isService ? "Jasa" : "Produk"],
    ["Tipe permukaan", surfaceLabels[entry.surface]],
    ["Dimensi", entry.dimensions],
    ["Bearing bar", entry.bearing_bar],
    ["Pitch", entry.pitch],
    ["Finishing", entry.finishing],
    ["Satuan", entry.unit],
  ];
  return <>
    <div className="detail-breadcrumb-bar">
      <div className="frame">
        <Breadcrumbs parent={{ href: "/katalog", label: "Katalog" }} current={entry.name} />
      </div>
    </div>
    <section className="frame catalog-page detail-page">
      <div className="product-sheet">
        <div className="sheet-media">
          <div className="detail-image">
            <Photo source={entry.image_url} alt={productPhotoAlt(entry)} sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(52vw - 30px), min(680px, calc(52vw - 56px))" priority />
          </div>
          {wa && <aside className="sheet-contact">
            <div className="sheet-contact-copy">
              <h2>Butuh ukuran khusus?</h2>
              <p>Diskusikan spesifikasi, ukuran custom, atau estimasi pengerjaan dengan tim kami.</p>
            </div>
            <a className="button secondary sheet-contact-cta" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={17} aria-hidden="true" /> Konsultasi via WhatsApp</a>
          </aside>}
        </div>
        <div className="sheet-sidebar">
          <header className="sheet-heading">
            <p className="detail-kicker">{isService ? "Jasa" : "Produk"}</p>
            <h1>{entry.name}</h1>
            <p>{entry.description}</p>
          </header>
          <div className="sheet-order">
            <div className="detail-price">
              <strong>{price(entry)}</strong>
              <span className="detail-stock-text">{stockLabels[entry.stock_status]}</span>
            </div>
            <AddToCart product={entry} />
          </div>
          <div className="sheet-specs">
            <h2>Spesifikasi</h2>
            <dl className="detail-spec-list">
              {specs.filter(([, value]) => value).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          </div>
        </div>
      </div>
      <div className="detail-back">
        <Link className="text-link inline-link" href="/katalog"><ArrowLeft size={17} /> Kembali ke katalog</Link>
      </div>
    </section>
  </>;
}
