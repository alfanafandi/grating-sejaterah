import { publicBrand } from "@/lib/business";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PortfolioGrid } from "@/components/portfolio-showcase";
import { projects } from "@/lib/catalog";

export const metadata = {
  title: "Portofolio Proyek Steel Grating Galvanis",
  description: `Dokumentasi proyek steel grating galvanis untuk penutup saluran drainase, platform kerja, dan pekerjaan fabrikasi besi ${publicBrand}.`,
};

export default async function Portfolio() {
  const entries = await projects();
  return <>
    <section className="portfolio-intro">
      <div className="frame">
        <Breadcrumbs current="Portofolio" />
        <div className="page-heading">
          <h1>Portofolio</h1>
          <p>Dokumentasi pekerjaan dan penerapan grating.</p>
        </div>
      </div>
    </section>
    <section className="frame catalog-page">
      {entries.length ? <PortfolioGrid entries={entries} /> :
        <div className="panel empty">Belum ada proyek yang dipublikasikan.</div>}
    </section>
  </>;
}
