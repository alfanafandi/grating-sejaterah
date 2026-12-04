import Link from "next/link";
import { Photo } from "@/components/catalog";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { profile } from "@/lib/catalog";

export const metadata = {
  title: "Profil Bengkel Steel Grating Galvanis",
  description: "Profil usaha GRATING SEJAHTERA di Buduran, Sidoarjo, kapasitas bengkel fabrikasi steel grating galvanis, dan keterangan mutu pekerjaan.",
};

export default async function Profile() {
  const company = await profile();
  const companyName = company?.company_name && company.company_name !== "UD Grating Sejahterah" ? company.company_name : "GRATING SEJAHTERA";
  return <section className="frame catalog-page">
    <Breadcrumbs current="Profil bengkel" />
    <div className="detail-grid public-story">
      <article className="detail-info"><h1>{companyName}</h1><p className="preserve">{company?.description}</p>
        {company?.capacity && <><h3>Kapasitas bengkel</h3><p className="preserve">{company.capacity}</p></>}
        {company?.quality && <><h3>Mutu dan legalitas</h3><p className="preserve">{company.quality}</p></>}
        <Link className="button secondary" href="/kontak">Kontak dan lokasi</Link>
      </article>
      <figure className="detail-image"><Photo source="/images/hero.webp" alt="Mesin potong plat dan fabrikasi baja untuk komponen steel grating galvanis di bengkel" sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(47.5vw - 30px), min(625px, calc(47.5vw - 56px))" priority /><figcaption className="demo-note">Proses fabrikasi di bengkel</figcaption></figure>
    </div>
  </section>;
}
