# Bukti perbaikan alfan-dev • 28 Desember 2026

Build lokal Next.js 16.4.6 berhasil. Pengujian memakai data sintetis dan MySQL Laragon sementara. Tidak ada deployment atau perubahan basis data produksi.

| Alur dan temuan audit | Hasil verifikasi lokal |
|---|---|
| Kontak dan profil • 01, 08 | Tujuh halaman dan draf RFQ menggunakan nomor profil yang sama. Jam mengikuti profil. Produk unggulan mengambil stok dari katalog. Nomor, nama resmi, peta dan penonaktifan mode demo di Vercel tetap perlu verifikasi sebelum rilis. |
| Katalog dan checkout • 09–12 | Pencarian 25x3 mm menemukan Grating Polos pada 360 px. Empat label wajib terlihat. Batas jenis dan jumlah, kunci percobaan ulang serta spesifikasi panjang lolos tes. Kunci cadangan hanya bertahan di memori bila penyimpanan diblokir. Produk baru tanpa kelompok teknis masuk kelompok umum sesuai jenis. |
| Tahapan dan aksesibilitas • 02, 15 | Kelima label sesuai tujuan. Escape mengembalikan fokus ke tombol lanjut di RFQ 31. RFQ 32 mencapai tahap 6 dan tetap Lunas setelah dibuka ulang. |
| Harga dan pembayaran • 03–05 | Harga terkunci setelah DP. Selisih pembayaran dan tiga daftar item tidak sah ditolak. Isian 12.500,50 terbaca sebagai Rp12.500,50. |
| Invoice • 06, 13 | Nomor dibedakan per tahap dan revisi. Draf berubah ke GS/INV/32/DP/R1 setelah unduh PNG. Sepuluh halaman PDF ditinjau. Tidak ada baris terbelah dan kelompok total utuh. [PNG 2480 × 3507](uji-32.png), [1 item](uji-32.pdf), [12 item](uji-33.pdf), [30 item](uji-34.pdf). |
| Pembatalan dan rekap • 07 | Admin mencatat sekali nominal pengembalian aktual di luar situs. Rekap memisahkan bruto, pengembalian dan neto berdasarkan WIB. |
| Media • 14 | Foto lokal yang masih dipakai bertahan, foto tanpa referensi dihapus. Blob Vercel belum diuji. |
| SEO dan performa • 16, 17 | Sitemap dan noindex diverifikasi. Paginasi 25 + 1 lolos. 100 permintaan HTML lokal sukses. Belum mengukur 4G atau uptime produksi. |

## Verifikasi rilis

- Admin lokal lulus untuk sesi masuk dan keluar, profil, produk, jasa, portofolio serta penggantian foto. Tes memanggil server action asli dengan simulasi cookie, navigasi dan invalidasi cache Next.js.
- Vercel Production memakai main. Pemeriksaan baca-saja lewat TLS dengan target runtime yang cocok menemukan dua tabel belum tersedia (inquiry_invoices, inquiry_refunds), empat kolom belum tersedia (opening_hours, pricing_revision, requested_quantity, requested_price) dan spec_snapshot belum sepanjang 600 karakter. Tidak ada data pesanan yang dibaca untuk pemeriksaan ini.
- Mode demo aktif, nomor WhatsApp profil tidak lolos validasi atau kosong, URL peta profil belum HTTPS atau kosong. Konfigurasi Blob terdeteksi. Informasi rekening dari PAYMENT_BANK_INFO tidak terdeteksi. Konfirmasi tujuan kontak dan informasi pembayaran sebelum transaksi nyata.
- Vercel Preview belum memiliki variabel lingkungan saat pemeriksaan. Gunakan MySQL dan penyimpanan uji terisolasi. Jangan menyalin kredensial produksi.
- [Migrasi sekali jalan](../../sql/upgrade-alfan-dev.sql) diuji dari skema 0f21850 pada MySQL sementara. Cadangkan data, periksa struktur target dan uji pada staging sebelum penerapan yang disetujui. DDL MySQL dapat tersimpan sebagian bila terhenti. Periksa lagi dengan `node scripts/check-release.mjs` di lingkungan target dengan TLS. Skrip ini hanya membaca metadata dan kesiapan kontak.

## Menjalankan ulang

Gunakan Node 24 dan MySQL 8 Laragon. Jalankan `node --test tests/*.test.mjs`, `npm run build`, lalu `node tests/verify-local.mjs`. Server uji memeriksa direktori data sementara sebelum setup. Untuk browser tambahkan `--browser` dan tekan Enter setelah selesai. Gunakan scripts/setup.mjs hanya untuk setup lokal di alur uji ini. Data lama yang sudah terpotong tidak dapat dipulihkan dari skema baru.

## Log pengujian

```text
✔ nominal desimal dan batas kolom DECIMAL(15,2) (1.8502ms)
✔ lima tindakan aktif sesuai tujuan dan akhir tanpa aksi (0.2289ms)
✔ nomor profil diprioritaskan, URL kosong tidak pernah dibangun (0.3092ms)
✔ logo rusak atau macet mengakhiri ekspor dengan galat (25.2167ms)
✔ pencarian ukuran, bearing bar, pitch dan permukaan (1.4302ms)
✔ jenis ke-31 ditolak, produk lama tetap bisa ditambah sampai 99.999 (1.2598ms)
✔ pemulihan membuang data rusak, duplikat dan kelebihan jenis (0.4913ms)
✔ kunci percobaan ulang bertahan ketika akses penyimpanan ditolak (0.6532ms)
✔ kunci dari sesi tetap dipakai saat penulisan gagal dan diabaikan setelah sukses (0.3425ms)
✔ URL deployment dan sitemap hanya berisi halaman publik (1.3329ms)
ℹ tests 10
ℹ suites 0
ℹ pass 10
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 278.7029

PASS migrasi dari 0f21850, 7/7 perubahan skema sebelum setup
PASS setup MySQL sementara dua kali
PASS 01/11/12 RFQ konkuren satu ID, item kedua gagal rollback, nomor WA dan spesifikasi panjang
PASS 04 total Rp1.000.000 tetap setelah tiga penolakan item hilang, ganda, dan asing
PASS 06 revisi dan tahap unik, snapshot asli utuh GS/INV/1/DP/R1 GS/INV/1/DP/R2 GS/INV/1/PL/R2
PASS 02/03 revisi setelah DP ditolak, selisih diblokir, Rp200.000 + Rp800.000 = Rp1.000.000
PASS 07 batas WIB, Januari neto 400000, Februari bruto 800000, pengembalian 150000, neto 650000
PASS 17 paginasi 26 RFQ aktif menjadi 25 + 1 tanpa duplikasi
PASS 14 PNG, penolakan ukuran dan jenis, foto bersama dipertahankan dan yatim dihapus
PASS sesi admin, profil, produk dan jasa aktif/nonaktif, portofolio, penggantian foto
✓ Running next.config.mjs took 38ms
PASS 01/08/10 semua tautan WA di 7 halaman dan draf RFQ sesuai profil, jam baru, HTTP 201/200/409/400
PASS 16 sitemap dan noindex, 3 pengalihan, 3 penolakan API tanpa sesi
PASS 17 katalog lokal 100/100, p50/p95/maks ms 858 930 931
```
