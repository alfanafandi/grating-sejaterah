import { Clock, Mail, MapPin, MessageCircle } from "lucide-react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { consultation, profile } from "@/lib/catalog";

export const metadata = {
  title: "Kontak & Konsultasi Steel Grating Galvanis",
  description: "Hubungi bengkel GRATING SEJAHTERA di Buduran, Sidoarjo lewat WhatsApp, email, atau Google Maps untuk konsultasi ukuran dan penawaran steel grating galvanis.",
};

export default async function Contact() {
  const company = await profile();
  const address = company?.address && company.address !== "Sidoarjo, Jawa Timur" ? company.address : "Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.";
  const wa = consultation("", company?.whatsapp_number || "6289687214715");
  return <section className="frame catalog-page">
    <Breadcrumbs current="Kontak bengkel" />
    <div className="page-heading"><h1>Kontak GRATING SEJAHTERA</h1><p>Diskusikan spesifikasi steel grating galvanis, kebutuhan ukuran custom, dan layanan fabrikasi dengan tim kami.</p></div>
    <div className="contact-grid">
      <article className="panel"><MapPin /><h2>Lokasi workshop</h2><p>{address}</p>
        {company?.maps_url && <a className="text-link" href={company.maps_url} target="_blank" rel="noreferrer">Buka di Google Maps</a>}</article>
      <article className="panel"><Clock /><h2>Jam operasional</h2><p>08.00 sampai 16.00</p></article>
      <article className="panel"><MessageCircle /><h2>WhatsApp</h2>
        <p>089687214715</p>
        {wa ? <a className="button primary" href={wa} target="_blank" rel="noreferrer">Konsultasi via WhatsApp</a> : <p>Nomor WhatsApp belum tersedia.</p>}</article>
      {company?.email && <article className="panel"><Mail /><h2>Email</h2><a className="text-link" href={"mailto:" + company.email}>{company.email}</a></article>}
    </div>
  </section>;
}
