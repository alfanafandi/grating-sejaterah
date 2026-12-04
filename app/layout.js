import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata = {
  title: { default: "GRATING SEJAHTERA — Steel Grating Galvanis & Fabrikasi Besi", template: "%s | GRATING SEJAHTERA" },
  description: "Bengkel steel grating galvanis dan jasa fabrikasi besi di Buduran, Sidoarjo. Lihat spesifikasi produk, portofolio proyek, dan ajukan penawaran melalui WhatsApp.",
};

export default function RootLayout({ children }) {
  return <html lang="id"><body>{children}</body></html>;
}
