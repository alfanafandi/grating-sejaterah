import { publicBrand, publicBusiness } from "@/lib/business";
import Link from "next/link";
import { ArrowRight, ExternalLink, Factory, Layers, Scissors, ShieldCheck, Wrench } from "lucide-react";
import { WorkshopGallery } from "@/components/workshop-gallery";
import { Photo } from "@/components/catalog";
import { PortfolioCarousel } from "@/components/portfolio-showcase";
import { consultation, products, profile, projects } from "@/lib/catalog";
import { price, stockLabels, isIllustratedProductPhoto, productPhotoAlt } from "@/lib/format";

export const metadata = {
  title: { absolute: `Steel Grating Galvanis & Fabrikasi Besi | ${publicBrand}` },
  description: "Pusat steel grating galvanis di Buduran, Sidoarjo untuk penutup saluran drainase, lantai platform, dan anak tangga. Tersedia ukuran standar maupun fabrikasi custom.",
};

const services = [
  { icon: Wrench, title: "Jasa las", desc: "Pengelasan konstruksi baja dan panel grating dengan hasil presisi dan kuat." },
  { icon: Scissors, title: "Potong plat", desc: "Pemotongan plat besi sesuai ukuran gambar kerja dan kebutuhan proyek." },
  { icon: Layers, title: "Bending dan tekuk plat", desc: "Pembentukan dan penekukan plat besi untuk struktur maupun rangka." },
  { icon: ShieldCheck, title: "Jasa galvanis", desc: "Pelapisan galvanis untuk perlindungan maksimal terhadap karat dan korosi." },
  { icon: Factory, title: "Manufaktur", desc: "Produksi steel grating dan komponen fabrikasi besi skala proyek." },
];

export default async function Home() {
  const [entries, company, gallery] = await Promise.all([products(), profile(), projects()]);
  const demo = process.env.DEMO_MODE === "1";
  const { address, name, hours, displayPhone, maps, embed } = publicBusiness(company);
  const wa = consultation("", company?.whatsapp_number);
  const featured = entries.find(item => item.type === "PRODUK" && item.stock_status === "TERSEDIA")
    || entries.find(item => item.type === "PRODUK");
  const waProduct = consultation(featured?.name, company?.whatsapp_number);
  const applications = [];
  for (const entry of entries) {
    if (entry.type === "JASA") continue;
    if (applications.some((item) => item.category_id === entry.category_id)) continue;
    applications.push(entry);
    if (applications.length === 3) break;
  }

  return <>
    <section className="home-hero">
      <div className="home-hero-grid">
        <div className="home-hero-copy">
          <p className="hero-kicker">Fabrikasi baja di Sidoarjo</p>
          <h1>Steel Grating<br />Galvanis</h1>
          <p>Panel untuk saluran air, lantai platform, dan anak tangga. Pilih ukuran standar atau pesan sesuai gambar kerja.</p>
          <div className="hero-links">
            <Link href="/katalog" className="button primary">Lihat katalog <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link href="/portofolio">Lihat proyek</Link>
          </div>
        </div>
        <WorkshopGallery />
      </div>
    </section>

    {featured && <section className="frame home-featured" id="produk-unggulan">
      <div className="home-featured-grid">
        <div className="home-featured-media">
          <Photo source={featured.image_url} alt={productPhotoAlt(featured)} />
        </div>
        <div className="home-featured-copy">
          <p className="eyebrow">Produk unggulan</p>
          <h2>{featured.name}</h2>
          <p>{featured.description}</p>
          <dl className="featured-specs">
            {featured.dimensions && <div><dt>Ukuran</dt><dd>{featured.dimensions}</dd></div>}
            {featured.bearing_bar && <div><dt>Bearing bar</dt><dd>{featured.bearing_bar}</dd></div>}
            <div><dt>Status</dt><dd>{stockLabels[featured.stock_status]}</dd></div>
            <div><dt>Harga</dt><dd>{price(featured)}</dd></div>
          </dl>
          <div className="home-featured-actions">
            {waProduct ? <a href={waProduct} target="_blank" rel="noreferrer" className="button primary">Tanya Harga via WhatsApp</a> :
              <Link href="/kontak" className="button primary">Hubungi kami</Link>}
            <Link href={"/katalog/" + featured.id} className="button secondary">Detail produk</Link>
          </div>
        </div>
      </div>
    </section>}

    <section className="frame home-services" id="layanan">
      <div className="section-title home-section-title">
        <div>
          <h2>Layanan fabrikasi</h2>
        </div>
      </div>
      <div className="service-grid">
        {services.map(({ icon: Icon, title, desc }) => <article key={title} className="panel service-card">
          <span className="service-icon" aria-hidden="true"><Icon size={22} /></span>
          <h3>{title}</h3>
          <p>{desc}</p>
        </article>)}
      </div>
    </section>

    <section className="frame home-catalog" id="aplikasi">
      <div className="section-title home-section-title">
        <div>
          <h2>Pilihan steel grating</h2>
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
        <h2>{name}</h2>
        {company?.description && <p>{company.description}</p>}
        <Link href="/profil" className="text-link rule-link">Tentang bengkel</Link>
      </div>
      <div>
        <h3>Butuh ukuran khusus?</h3>
        <p>Kirim ukuran, jumlah panel, dan gambar kerja ke {displayPhone} untuk meminta penawaran.</p>
        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="button primary">Konsultasi via WhatsApp</a> :
          <Link href="/kontak" className="button primary">Lihat kontak bengkel</Link>}
      </div>
    </section>

    <section className="home-map" id="lokasi-workshop" aria-labelledby="lokasi-workshop-heading">
      <div className="frame home-map-grid">
        <div className="home-map-copy">
          <h2 id="lokasi-workshop-heading">Kunjungi bengkel</h2>
          <p>{address}</p>
          <p>Jam operasional {hours}</p>
          <a
            href={maps}
            target="_blank"
            rel="noreferrer"
            className="button primary"
          >
            <ExternalLink size={17} aria-hidden="true" /> Petunjuk arah
          </a>
        </div>
        <div className="home-map-frame">
          <iframe
            title={"Peta lokasi " + name}
            src={embed}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  </>;
}
