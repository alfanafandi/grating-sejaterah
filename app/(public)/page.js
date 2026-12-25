import Link from "next/link";
import { ExternalLink, Factory, Layers, MapPin, Scissors, ShieldCheck, Wrench } from "lucide-react";
import { Photo } from "@/components/catalog";
import { PortfolioCarousel } from "@/components/portfolio-showcase";
import { consultation, products, profile, projects } from "@/lib/catalog";
import { isIllustratedProductPhoto, productPhotoAlt } from "@/lib/format";

export const metadata = {
  title: { absolute: "Steel Grating Galvanis & Fabrikasi Besi | GRATING SEJAHTERA" },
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
  const waNumber = company?.whatsapp_number || "6289687214715";
  const wa = consultation("", waNumber);
  const waProduct = consultation("Steel Grating Galvanis", waNumber);
  const address = company?.address && company.address !== "Sidoarjo, Jawa Timur" ? company.address : "Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.";
  const applications = [];
  for (const entry of entries) {
    if (entry.type === "JASA") continue;
    if (applications.some((item) => item.category_id === entry.category_id)) continue;
    applications.push(entry);
    if (applications.length === 3) break;
  }

  return <>
    <section className="home-hero">
      <div className="frame home-hero-grid">
        <div className="home-hero-copy">
          <p className="home-hero-brand">GRATING SEJAHTERA</p>
          <h1>Steel Grating Galvanis</h1>
          <p className="home-hero-tagline">&ldquo;Precision in Every Grid, Strength in Every Structure.&rdquo;</p>
          <p>Panel steel grating galvanis untuk drainase, platform, dan tangga. Tersedia ukuran standar maupun ukuran custom sesuai kebutuhan proyek Anda.</p>
          <Link href="/katalog" className="button primary">Lihat katalog</Link>
        </div>
        <figure className="home-hero-photo">
          <Photo source="/images/hero.webp" alt="Panel steel grating galvanis di bengkel GRATING SEJAHTERA" sizes="(max-width: 780px) calc(100vw - 32px), (max-width: 1050px) calc(57.5vw - 34.5px), min(759px, calc(57.5vw - 64.4px))" priority />
          <figcaption>Panel steel grating galvanis</figcaption>
        </figure>
      </div>
    </section>

    <section className="frame home-featured" id="produk-unggulan">
      <div className="home-featured-grid">
        <div className="home-featured-media">
          <Photo source="/images/grating-workshop.webp" alt="Steel Grating Galvanis ukuran standar 90 cm x 6 meter" />
        </div>
        <div className="home-featured-copy">
          <p className="eyebrow">Produk unggulan</p>
          <h2>Steel Grating Galvanis</h2>
          <p>Grating galvanis ukuran 90 cm x 6 meter, tersedia dengan ketebalan 3 mm dan 5 mm. Produk tersedia dalam stok dan dapat dibuat dengan ukuran khusus sesuai kebutuhan pelanggan.</p>
          <dl className="featured-specs">
            <div><dt>Ukuran standar</dt><dd>90 cm x 6 meter</dd></div>
            <div><dt>Ketebalan</dt><dd>3 mm dan 5 mm</dd></div>
            <div><dt>Status</dt><dd><span className="stock tersedia">Tersedia stok</span></dd></div>
            <div><dt>Ukuran</dt><dd>Dapat custom sesuai kebutuhan</dd></div>
            <div><dt>Harga</dt><dd>By WhatsApp</dd></div>
          </dl>
          <div className="home-featured-actions">
            {waProduct ? <a href={waProduct} target="_blank" rel="noreferrer" className="button primary">Tanya Harga via WhatsApp</a> :
              <Link href="/kontak" className="button primary">Hubungi kami</Link>}
            <Link href="/katalog" className="button secondary">Lihat katalog</Link>
          </div>
        </div>
      </div>
    </section>

    <section className="frame home-services" id="layanan">
      <div className="section-title home-section-title">
        <div>
          <p className="eyebrow">Layanan bengkel</p>
          <h2>Layanan fabrikasi &amp; manufaktur</h2>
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
        <h2>GRATING SEJAHTERA</h2>
        {company?.description && <p>{company.description}</p>}
        <p className="home-contact-meta"><strong>Alamat:</strong> {address}<br /><strong>Jam operasional:</strong> 08.00 sampai 16.00<br /><strong>WhatsApp:</strong> 089687214715</p>
        <Link href="/profil" className="text-link rule-link">Tentang bengkel</Link>
      </div>
      <div>
        <h3>Butuh ukuran khusus atau penawaran harga?</h3>
        <p>Diskusikan dimensi, ketebalan, finishing galvanis, dan pengiriman langsung dengan tim kami melalui WhatsApp.</p>
        {wa ? <a href={wa} target="_blank" rel="noreferrer" className="button primary">Konsultasi via WhatsApp</a> :
          <Link href="/kontak" className="button primary">Lihat kontak bengkel</Link>}
      </div>
    </section>

    <section className="home-map" id="lokasi-workshop" aria-labelledby="lokasi-workshop-heading">
      <div className="frame home-map-grid">
        <div className="home-map-copy">
          <p className="eyebrow"><MapPin size={15} aria-hidden="true" style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />Workshop Grating Sejahterah</p>
          <h2 id="lokasi-workshop-heading">Kunjungi Workshop Kami</h2>
          <p>Ingin melihat lokasi workshop atau berkunjung langsung? Temukan lokasi Workshop Grating Sejahterah melalui peta berikut.</p>
          <a
            href="https://www.google.com/maps/place/Workshop+Grating+Sejahterah/data=!4m2!3m1!1s0x2dd7e56753b76611:0xb5d25b7aae11e8fc?hl=en"
            target="_blank"
            rel="noreferrer"
            className="button primary"
          >
            <ExternalLink size={17} aria-hidden="true" /> Lihat Petunjuk Arah
          </a>
        </div>
        <div className="home-map-frame">
          <iframe
            title="Peta lokasi Workshop Grating Sejahterah"
            src="https://maps.google.com/maps?cid=13101634848438741244&hl=id&output=embed"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
        </div>
      </div>
    </section>
  </>;
}
