import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Photo } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PortfolioGrid } from "@/components/portfolio-showcase";
import { consultation, profile, project, projects } from "@/lib/catalog";
import { date, projectPhotoAlt, truncateText } from "@/lib/format";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const entry = /^\d+$/.test(id) ? await project(id) : null;
  if (!entry) return { title: "Proyek tidak ditemukan" };
  return {
    title: entry.location ? `${entry.project_title} — ${entry.location}` : entry.project_title,
    description: truncateText(`Dokumentasi proyek steel grating galvanis: ${entry.project_title}. ${entry.description}`),
  };
}

export default async function PortfolioDetail({ params }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const [entry, company, gallery] = await Promise.all([project(id), profile(), projects()]);
  if (!entry) notFound();
  const wa = consultation(entry.project_title, company?.whatsapp_number);
  const otherProjects = gallery.filter((item) => item.id !== entry.id);
  const facts = [
    ["Lokasi", entry.location || "Tidak dicantumkan"],
    ["Klien", entry.client_name || "Tidak dicantumkan"],
    ["Tanggal selesai", entry.completion_date ? date(entry.completion_date) : "Tidak dicantumkan"],
  ];

  return <section className="frame catalog-page">
    <Breadcrumbs parent={{ href: "/portofolio", label: "Portofolio" }} current={entry.project_title} />
    <div className="detail-grid public-story">
      <article className="detail-info">
        <h1>{entry.project_title}</h1>
        <p className="preserve">{entry.description}</p>
        <div className="portfolio-detail-facts">
          <h2>Informasi proyek</h2>
          <table className="spec-table">
            <caption className="sr-only">Informasi proyek dari database</caption>
            <tbody>
              {facts.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}
            </tbody>
          </table>
        </div>
        {wa ? <a className="button primary" href={wa} target="_blank" rel="noreferrer"><MessageCircle size={18} /> Konsultasi via WhatsApp</a> :
          <Link className="button secondary" href="/kontak">Lihat kontak bengkel</Link>}
      </article>
      <div className="detail-image">
        <Photo source={entry.image_url} alt={projectPhotoAlt(entry)} sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(47.5vw - 30px), min(625px, calc(47.5vw - 56px))" priority />
      </div>
    </div>
    {otherProjects.length > 0 && <div className="portfolio-other-section">
      <div className="section-title">
        <h2>Proyek portofolio lainnya</h2>
        <Link href="/portofolio" className="text-link rule-link">Lihat semua portofolio</Link>
      </div>
      <PortfolioGrid entries={otherProjects} />
    </div>}
  </section>;
}
