import { Layers, Ruler, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { parseAdvantages } from "@/lib/about-defaults";

const icons = [ShieldCheck, Ruler, Layers, Sparkles, Wrench];

export function WhyChooseGrating({ className = "", rawText = "" }) {
  const advantages = parseAdvantages(rawText);

  return (
    <section className={`why-grating ${className}`.trim()} aria-labelledby="why-grating-heading">
      <div className="why-grating-header">
        <h2 id="why-grating-heading">Mengapa Memilih Steel Grating Kami?</h2>
      </div>
      <div className="why-grating-grid">
        {advantages.map(({ title, description }, index) => {
          const Icon = icons[index % icons.length];
          return (
            <article key={`${index}-${title}`} className="panel why-grating-card">
              <div className="why-grating-card-head">
                <span className="why-grating-icon" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <h3>
                  {index + 1}. {title}
                </h3>
              </div>
              {description && <p>{description}</p>}
            </article>
          );
        })}
      </div>
      <p className="why-grating-tagline">
        &ldquo;Precision in Every Grid, Strength in Every Structure.&rdquo;
      </p>
    </section>
  );
}
