import "@fontsource-variable/dm-sans";
import "./globals.css";
import { siteOrigin } from "@/lib/site-url";

export const metadata = {
  metadataBase: new URL(siteOrigin()),
  openGraph: { type: "website", locale: "id_ID", siteName: "GRATING SEJAHTERA", images: ["/images/hero.webp"] },
  title: { default: "GRATING SEJAHTERA — Steel Grating Galvanis & Fabrikasi Besi", template: "%s | GRATING SEJAHTERA" },
  description: "Bengkel steel grating galvanis dan jasa fabrikasi besi di Buduran, Sidoarjo. Lihat spesifikasi produk, portofolio proyek, dan ajukan penawaran melalui WhatsApp.",
};

export default function RootLayout({ children }) {
  return <html lang="id"><body>{children}</body></html>;
}
