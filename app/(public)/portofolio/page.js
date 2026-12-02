import { Breadcrumbs } from "@/components/breadcrumbs";
import { PortfolioCarousel, PortfolioGrid } from "@/components/portfolio-showcase";
import { projects } from "@/lib/catalog";

export const metadata = {
  title: "Portofolio Proyek Steel Grating Galvanis",
  description: "Dokumentasi proyek steel grating galvanis untuk penutup saluran drainase, platform kerja, dan pekerjaan fabrikasi besi UD Grating Sejahterah.",
};

export default async function Portfolio() {
  const entries = await projects();
  return <>
    <section className="frame portfolio-header">
      <Breadcrumbs current="Portofolio" />
      <div className="page-heading">
        <h1>Portofolio</h1>
        <p>Penerapan steel grating galvanis dan dokumentasi proyek dari database.</p>
      </div>
    </section>
    {entries.length ? <>
      <section className="portfolio-showcase-strip" aria-label="Carousel showcase portofolio">
        <div className="frame">
          <PortfolioCarousel entries={entries} eyebrow="Showcase portofolio" />
        </div>
      </section>
      {entries.length > 1 && <section className="frame portfolio-gallery-section" aria-label="Galeri semua proyek">
        <div className="section-title">
          <h2>Semua dokumentasi proyek</h2>
          <span className="carousel-counter">{entries.length} proyek</span>
        </div>
        <PortfolioGrid entries={entries} />
      </section>}
    </> : <section className="frame catalog-page"><div className="panel empty">Belum ada proyek yang dipublikasikan.</div></section>}
  </>;
}
