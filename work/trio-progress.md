# Perbaikan audit di alfan-dev

28 Desember 2026. Basis 0f21850. Profil 2 mengerjakan pencarian, keranjang, checkout dan SEO. Profil 3 mengintegrasikan kontak, katalog, media, pesanan, invoice dan verifikasi lokal. Profil 1 tidak diluncurkan untuk menghindari konflik sandbox. Tidak ada akses tulis produksi.

Tahap 1. Profil 2 mengubah komponen publik, lib/cart-state.js, lib/catalog-search.js, metadata dan tests/storefront.test.mjs. Enam tes lulus saat dijalankan ulang oleh profil 3. Saat penyimpanan sesi diblokir, cadangan di memori berlaku selama tab tidak dimuat ulang.

Tahap 2. Profil 3 menyatukan kontak dan stok, menyesuaikan skema, validasi harga, status, invoice per revisi, pengembalian dana, rekap, media dan paginasi. Verifikasi berikutnya mencakup build, MySQL terisolasi, browser dan ekspor.

Tahap 3. Build dan 10 tes unit lulus. Integrasi MySQL, 100 pembacaan katalog, dialog dan ekspor lokal diperiksa. Bukti dan batas verifikasi tercatat di docs/bukti-alfan-dev/README.md. Server sementara sudah dihentikan. Tahap ini selesai sebelum push.


Tahap 4. Profil 2 menambahkan uji CRUD admin dan memperbaiki pembersihan foto. Profil 3 memverifikasi build, 10 tes unit, migrasi dan seluruh integrasi, lalu memeriksa konfigurasi Vercel serta metadata MySQL produksi secara baca-saja. Rincian di docs/bukti-alfan-dev/README.md.
