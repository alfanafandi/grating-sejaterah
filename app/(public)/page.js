import Link from "next/link";
import { Photo } from "@/components/catalog";
import { PortfolioCarousel } from "@/components/portfolio-showcase";
import { consultation, products, profile, projects } from "@/lib/catalog";
import { isIllustratedProductPhoto, productPhotoAlt } from "@/lib/format";

export const metadata = {
  title: { absolute: "Steel Grating Galvanis & Fabrikasi Besi | UD Grating Sejahterah" },
  description: "Pusat steel grating galvanis di Sidoarjo untuk penutup saluran drainase, lantai platform, dan anak tangga. Tersedia ukuran standar maupun fabrikasi custom.",
};

export default async function Home() {
  const [entries, company, gallery] = await Promise.all([products(), profile(), projects()]);
  const demo = process.env.DEMO_MODE === "1";
  const wa = consultation("", company?.whatsapp_number);
  const applications = [];
  for (const entry of entries) {
    if (applications.some((item) => item.category_id === entry.category_id)) continue;
    applications.push(entry);
    if (applications.length === 3) break;
  }

  return <>
    <section className="home-hero">
      <div className="frame home-hero-grid">
        <div className="home-hero-copy">
          <h1>Steel grating<br />&amp; fabrikasi besi</h1>
          <p>Panel steel grating galvanis untuk drainase, platform, dan tangga. Pilih ukuran standar atau diskusikan kebutuhan dari gambar kerja Anda.</p>
          <Link href="/katalog" className="button primary">Lihat katalog</Link>
        </div>
        <figure className="home-hero-photo">
          <Photo source="/images/grating-workshop.webp" alt="Tumpukan panel steel grating galvanis siap kirim di bengkel UD Grating Sejahterah" sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(57.5vw - 34.5px), min(759px, calc(57.5vw - 64.4px))" priority />
          <figcaption>Panel steel grating galvanis di bengkel</figcaption>
        </figure>
      </div>
    </section>

    <section className="frame home-catalog" id="aplikasi">
      <div className="section-title home-section-title">
        <div>
          <h2>Aplikasi steel grating galvanis</h2>
          {demo && <p className="demo-note">Contoh produk untuk demo.</p>}
        </div>
        <Link href="/katalog" className="text-link rule-link">Lihat semua produk</Link>
      </div>
      {applications.length ? <div className="application-grid">{applications.map((entry) => <article key={entry.category_id} className="application">
        <div className="application-photo"><Photo source={entry.image_url} alt={productPhotoAlt(entry)} sizes="(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc((100vw - 72px) / 3), (max-width: 1050px) calc((100vw - 100px) / 3), min(427px, calc((100vw - 152px) / 3))" /></div>
        <div className="application-copy">
          <h3><Link href={"/katalog?kategori=" + entry.category_id}>{entry.category}</Link></h3>
          <p>{entry.name}{entry.dimensions && " · " + entry.dimensions}</p>
            {isIllustratedProductPhoto(entry.image_url) && <p className="demo-note">Ilustrasi produk.</p>}
        </div>
      </article>)}</div> :
        <p className="empty">Belum ada produk yang ditampilkan.</p>}
    </section>

    {gallery.length > 0 && <section className="home-project">
      <div className="frame">
        <PortfolioCarousel entries={gallery} eyebrow={demo ? "Contoh penerapan" : "Portofolio"} showAllLink />
      </div>
    </section>}

    <section className="frame home-contact">
      <div>
        <h2>Profil bengkel</h2>
        {company?.description && <p>{company.description}</p>}
        <Link href="/profil" className="text-link rule-link">Tentang bengkel</Link>
      </div>
      <div>
        <h3>Butuh ukuran khusus?</h3>
        <p>Diskusikan dimensi, finishing, dan pengiriman dengan tim bengkel.</p>
        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="button primary">Konsultasi via WhatsApp</a> :
          <Link href="/kontak" className="button primary">Lihat kontak bengkel</Link>}
      </div>
    </section>
  </>;
}
