import Link from "next/link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Photo } from "@/components/catalog";
import { WhyChooseGrating } from "@/components/why-choose-grating";
import { defaultAboutText } from "@/lib/about-defaults";
import { profile } from "@/lib/catalog";
import { normalizeToEditorHtml } from "@/lib/rich-text";

export const metadata = {
  title: "Profil Bengkel Steel Grating Galvanis",
  description:
    "Profil usaha GRATING SEJAHTERA di Buduran, Sidoarjo — spesialis steel grating galvanis dan solusi fabrikasi logam untuk proyek industri, drainase, platform, dan tangga.",
};

export default async function Profile() {
  const company = await profile();
  const companyName = company?.company_name && company.company_name !== "UD Grating Sejahterah" ? company.company_name : "GRATING SEJAHTERA";
  const aboutHtml = normalizeToEditorHtml(company?.about_content?.trim() || defaultAboutText);

  return (
    <section className="frame catalog-page about-page">
      <Breadcrumbs current="Profil bengkel" />

      <header className="about-heading">
        <p className="about-kicker">{companyName}</p>
        <h1>Spesialis Steel Grating Galvanis dan Solusi Fabrikasi Logam</h1>
      </header>

      <div className="about-grid">
        <article className="about-story">
          <div className="about-paragraphs about-rich-content" dangerouslySetInnerHTML={{ __html: aboutHtml }} />

          <blockquote className="about-quote">
            Steel Grating Specialist &ndash; Delivering Quality, Strength, and Precision.
          </blockquote>

          {company?.capacity && (
            <div className="about-extra">
              <h2>Kapasitas bengkel</h2>
              <p className="preserve">{company.capacity}</p>
            </div>
          )}

          {company?.quality && (
            <div className="about-extra">
              <h2>Mutu dan legalitas</h2>
              <p className="preserve">{company.quality}</p>
            </div>
          )}
        </article>

        <aside className="about-media">
          <figure className="about-figure">
            <Photo
              source="/images/hero.webp"
              alt="Mesin potong plat dan fabrikasi baja untuk komponen steel grating galvanis di bengkel"
              sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(40vw - 24px), 480px"
              priority
            />
            <figcaption className="about-caption">Proses fabrikasi di bengkel</figcaption>
          </figure>

          <div className="about-actions">
            <Link className="button primary" href="/katalog">
              Lihat Katalog
            </Link>
            <Link className="button secondary" href="/kontak">
              Kontak Kami
            </Link>
          </div>
        </aside>
      </div>

      <WhyChooseGrating className="about-why" rawText={company?.why_choose || ""} />
    </section>
  );
}
