"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { Photo } from "./catalog";
import { date, projectPhotoAlt, truncateText } from "@/lib/format";

export function PortfolioCarousel({
  entries,
  eyebrow = "Portofolio",
  headingTag = "h2",
  showAllLink = false,
}) {
  const [index, setIndex] = useState(0);
  if (!entries.length) return null;

  const currentIndex = ((index % entries.length) + entries.length) % entries.length;
  const active = entries[currentIndex];
  const Heading = headingTag;
  const meta = [active.location, active.completion_date ? date(active.completion_date) : ""].filter(Boolean).join(" · ");

  const step = (delta) => setIndex((currentIndex + delta + entries.length) % entries.length);

  return <div className="portfolio-carousel" role="region" aria-roledescription="carousel" aria-label="Showcase portofolio">
    <div className="home-project-grid">
      <div className="home-project-copy">
        <p className="eyebrow" aria-live="polite">
          {eyebrow}{entries.length > 1 ? ` · ${currentIndex + 1} / ${entries.length}` : ""}
        </p>
        <Heading>{active.project_title}</Heading>
        {meta && <p className="portfolio-meta-line">{meta}</p>}
        <p>{truncateText(active.description, 150)}</p>
        <div className="showcase-actions">
          <Link href={"/portofolio/" + active.id} className="text-link rule-link">Lihat detail proyek</Link>
          {showAllLink && <Link href="/portofolio" className="text-link rule-link">Lihat semua portofolio</Link>}
        </div>
        {entries.length > 1 && <div className="carousel-nav">
          <button type="button" className="icon-button carousel-button" aria-label="Proyek sebelumnya" onClick={() => step(-1)}>
            <ChevronLeft size={19} />
          </button>
          <div className="carousel-dots" role="tablist" aria-label="Pilih proyek portofolio">
            {entries.map((entry, itemIndex) => <button key={entry.id} type="button" role="tab"
              aria-selected={itemIndex === currentIndex}
              aria-label={`Proyek ${itemIndex + 1}: ${entry.project_title}`}
              className={itemIndex === currentIndex ? "carousel-dot active" : "carousel-dot"}
              onClick={() => setIndex(itemIndex)} />)}
          </div>
          <button type="button" className="icon-button carousel-button" aria-label="Proyek berikutnya" onClick={() => step(1)}>
            <ChevronRight size={19} />
          </button>
        </div>}
      </div>
      <Link className="showcase-media" href={"/portofolio/" + active.id} aria-label={"Buka detail " + active.project_title}>
        <Photo
          source={active.image_url}
          alt={projectPhotoAlt(active)}
          sizes="(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc(55vw - 19px), min(722px, 55vw)"
          priority
        />
      </Link>
    </div>
  </div>;
}

export function PortfolioGrid({ entries }) {
  return <div className="product-grid portfolio-grid">
    {entries.map((entry) => {
      const summary = entry.description
        ? truncateText(entry.description, 130)
        : [entry.location, entry.completion_date ? date(entry.completion_date) : ""].filter(Boolean).join(" · ");
      return <article className="product-card catalog-card" key={entry.id}>
        <div className="product-image">
          <Photo
            source={entry.image_url}
            alt={projectPhotoAlt(entry)}
            priority={entries.length === 1}
            sizes="(max-width: 500px) calc(100vw - 32px), (max-width: 780px) calc(50vw - 27px), (max-width: 1050px) calc(50vw - 41px), min(649px, calc(50vw - 67px))"
          />
        </div>
        <div className="product-info">
          <h3><Link className="product-link" href={"/portofolio/" + entry.id}>{entry.project_title}</Link></h3>
          {summary && <p>{summary}</p>}
          <span aria-hidden="true" className="project-open">Lihat proyek <ArrowRight size={17} /></span>
        </div>
      </article>;
    })}
  </div>;
}
