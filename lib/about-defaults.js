export const defaultAboutParagraphs = [
  "Kami merupakan perusahaan yang bergerak di bidang manufaktur dan fabrikasi logam, dengan spesialisasi utama dalam produksi Steel Grating Galvanis untuk berbagai kebutuhan industri, konstruksi, infrastruktur, dan komersial.",
  "Kami menyediakan berbagai solusi steel grating dengan pilihan ukuran, dimensi, ketebalan, serta spesifikasi yang dapat disesuaikan dengan kebutuhan proyek. Produk kami dirancang untuk memenuhi kebutuhan aplikasi seperti industrial flooring, walkway, platform kerja, penutup saluran drainase, hingga berbagai konstruksi berbasis baja.",
  "Selain produksi steel grating, kami juga menyediakan layanan fabrikasi logam yang meliputi jasa pengelasan (welding), pemotongan plat (plate cutting), bending, tekuk plat (sheet metal bending), serta jasa galvanisasi.",
  "Dengan mengutamakan kualitas material, ketelitian fabrikasi, presisi dimensi, dan proses pengerjaan yang terkontrol, kami berkomitmen menghadirkan produk dan layanan yang mampu memenuhi spesifikasi serta kebutuhan setiap pelanggan.",
  "Kami hadir sebagai mitra manufaktur dan fabrikasi terpercaya untuk mendukung kebutuhan kontraktor, perusahaan industri, pengembang infrastruktur, dan berbagai sektor usaha lainnya.",
];

export const defaultAboutText = defaultAboutParagraphs.join("\n\n");

export const defaultAdvantages = [
  {
    title: "Perlindungan Galvanis",
    description:
      "Lapisan galvanis celup panas melindungi baja dari karat, kelembapan, dan korosi sehingga umur pakai panel jauh lebih panjang.",
  },
  {
    title: "Custom Specification",
    description:
      "Ukuran, dimensi panel, ketebalan bearing bar, hingga jarak pitch dapat disesuaikan dengan gambar kerja dan kebutuhan proyek Anda.",
  },
  {
    title: "Konstruksi Kuat",
    description:
      "Dirancang untuk menahan beban berat secara stabil pada saluran drainase, lantai platform industri, walkway, maupun anak tangga.",
  },
  {
    title: "Presisi Fabrikasi",
    description:
      "Mengutamakan ketelitian pemotongan dan pengelasan agar setiap panel rapi, kokoh, dan mudah dipasang di lapangan.",
  },
  {
    title: "Solusi Terintegrasi",
    description:
      "Didukung layanan bengkel lengkap mulai dari jasa las, potong, tekuk, bending, hingga pengadaan steel grating siap pasang.",
  },
];

export const defaultWhyChooseText = defaultAdvantages
  .map((item) => `${item.title} | ${item.description}`)
  .join("\n");

export function parseAdvantages(raw) {
  if (!raw || !raw.trim()) return defaultAdvantages;
  const parsed = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf("|");
      if (separator === -1) return { title: line, description: "" };
      return {
        title: line.slice(0, separator).trim(),
        description: line.slice(separator + 1).trim(),
      };
    })
    .filter((item) => item.title);
  return parsed.length ? parsed : defaultAdvantages;
}
