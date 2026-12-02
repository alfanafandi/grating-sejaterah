import "@fontsource-variable/dm-sans";
import "./globals.css";

export const metadata = {
  title: { default: "UD Grating Sejahterah — Steel Grating Galvanis & Fabrikasi Besi", template: "%s | UD Grating Sejahterah" },
  description: "Bengkel steel grating galvanis dan jasa fabrikasi besi di Sidoarjo. Cek spesifikasi panel, portofolio proyek, dan ajukan penawaran melalui WhatsApp.",
};

export default function RootLayout({ children }) {
  return <html lang="id"><body>{children}</body></html>;
}
