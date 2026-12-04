-- SQL Dump disesuaikan untuk project UD Grating Sejahterah
-- Sumber: grating_sejahterah.sql (disesuaikan dengan sql/schema.sql & scripts/setup.mjs)

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

CREATE DATABASE IF NOT EXISTS `grating_sejahterah`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE `grating_sejahterah`;

-- --------------------------------------------------------
-- Struktur tabel `admin_sessions`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `admin_sessions` (
  `token_hash` char(64) NOT NULL,
  `user_id` int UNSIGNED NOT NULL,
  `expires_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------
-- Struktur & data tabel `categories`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `categories` (
  `id` int UNSIGNED NOT NULL,
  `name` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `categories` (`id`, `name`) VALUES
(1, 'Drainase'),
(2, 'Platform'),
(3, 'Tangga');

-- --------------------------------------------------------
-- Struktur & data tabel `company_profiles`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `company_profiles` (
  `id` int UNSIGNED NOT NULL,
  `company_name` varchar(150) NOT NULL,
  `description` text NOT NULL,
  `address` varchar(255) NOT NULL,
  `maps_url` varchar(512) NOT NULL,
  `email` varchar(100) NOT NULL,
  `whatsapp_number` varchar(20) NOT NULL,
  `capacity` text NOT NULL,
  `quality` text NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `company_profiles` (`id`, `company_name`, `description`, `address`, `maps_url`, `email`, `whatsapp_number`, `capacity`, `quality`) VALUES
(1, 'GRATING SEJAHTERA', 'Bengkel steel grating galvanis dan fabrikasi besi untuk kebutuhan proyek.', 'Jalan Ir Juanda, No. 22, utara Balai Desa Damarsi, Buduran, Sidoarjo.', '', '', '6289687214715', '', '');

-- --------------------------------------------------------
-- Struktur tabel `inquiries`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` int UNSIGNED NOT NULL,
  `customer_name` varchar(100) NOT NULL,
  `customer_phone` varchar(20) NOT NULL,
  `shipping_address` varchar(255) NOT NULL,
  `custom_notes` text NOT NULL,
  `status` enum('BARU','PENAWARAN_DIKIRIM','DIPROSES','SELESAI','BATAL') NOT NULL DEFAULT 'BARU',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `idempotency_key` char(36) NOT NULL,
  `request_hash` char(64) NOT NULL,
  `whatsapp_url` text
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------
-- Struktur tabel `inquiry_items`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `inquiry_items` (
  `id` int UNSIGNED NOT NULL,
  `inquiry_id` int UNSIGNED NOT NULL,
  `product_id` int UNSIGNED NOT NULL,
  `quantity` int UNSIGNED NOT NULL,
  `product_name_snapshot` varchar(150) NOT NULL,
  `unit_price_snapshot` decimal(15,2) DEFAULT NULL,
  `unit_snapshot` varchar(32) NOT NULL,
  `item_notes` text NOT NULL,
  CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- --------------------------------------------------------
-- Struktur & data tabel `portfolios`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `portfolios` (
  `id` int UNSIGNED NOT NULL,
  `project_title` varchar(150) NOT NULL,
  `client_name` varchar(100) NOT NULL DEFAULT '',
  `location` varchar(150) NOT NULL DEFAULT '',
  `completion_date` date DEFAULT NULL,
  `description` text NOT NULL,
  `image_url` varchar(255) NOT NULL DEFAULT '',
  `is_published` tinyint(1) NOT NULL DEFAULT '0'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `portfolios` (`id`, `project_title`, `client_name`, `location`, `completion_date`, `description`, `image_url`, `is_published`) VALUES
(1, 'Pemasangan grating pada saluran drainase', '', '', NULL, 'Dokumentasi panel grating yang dipasang sebagai penutup saluran drainase.', '/images/drainage-installation.webp', 1);

-- --------------------------------------------------------
-- Struktur & data tabel `products`
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `products` (
  `id` int UNSIGNED NOT NULL,
  `category_id` int UNSIGNED NOT NULL,
  `name` varchar(150) NOT NULL,
  `type` enum('PRODUK','JASA') NOT NULL DEFAULT 'PRODUK',
  `surface` enum('PLAIN','SERRATED') DEFAULT NULL,
  `description` text NOT NULL,
  `dimensions` varchar(100) NOT NULL DEFAULT '',
  `bearing_bar` varchar(100) NOT NULL DEFAULT '',
  `pitch` varchar(100) NOT NULL DEFAULT '',
  `finishing` varchar(100) NOT NULL DEFAULT '',
  `unit` varchar(32) NOT NULL,
  `price_type` enum('TETAP','CUSTOM') NOT NULL,
  `base_price` decimal(15,2) DEFAULT NULL,
  `stock_status` enum('TERSEDIA','PRE_ORDER','HABIS') NOT NULL,
  `image_url` varchar(255) NOT NULL DEFAULT '',
  `is_active` tinyint(1) NOT NULL DEFAULT '1'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `products` (`id`, `category_id`, `name`, `type`, `surface`, `description`, `dimensions`, `bearing_bar`, `pitch`, `finishing`, `unit`, `price_type`, `base_price`, `stock_status`, `image_url`, `is_active`) VALUES
(1, 1, 'Grating Polos', 'PRODUK', 'PLAIN', 'Panel kisi dengan permukaan polos untuk penutup saluran.', '1.000 × 1.000 mm', '25 × 3 mm', '30 × 100 mm', 'Galvanis celup panas', 'lembar', 'TETAP', 425000.00, 'TERSEDIA', '/images/plain.webp', 1),
(2, 2, 'Grating Bergerigi', 'PRODUK', 'SERRATED', 'Panel bergigi untuk area kerja dan jalur pejalan kaki.', 'Menyesuaikan gambar kerja', '32 × 5 mm', '30 × 100 mm', 'Galvanis celup panas', 'lembar', 'CUSTOM', NULL, 'PRE_ORDER', '/images/serrated.webp', 1),
(3, 3, 'Anak Tangga Grating', 'PRODUK', 'SERRATED', 'Anak tangga kisi baja dengan pelat samping untuk pemasangan.', '750 × 250 mm', '25 × 3 mm', '30 × 100 mm', 'Galvanis celup panas', 'unit', 'TETAP', 285000.00, 'TERSEDIA', '/images/stair.webp', 1);

-- --------------------------------------------------------
-- Struktur & data tabel `users`
-- Catatan: jika lupa password akun admin bawaan dump ini,
-- hapus baris user `admin` lalu jalankan `npm run db:setup`
-- dengan ADMIN_PASSWORD di `.env.local`.
-- --------------------------------------------------------

CREATE TABLE IF NOT EXISTS `users` (
  `id` int UNSIGNED NOT NULL,
  `username` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `users` (`id`, `username`, `name`, `password_hash`) VALUES
(1, 'admin', 'Admin Bengkel', '$2b$12$HI37zgwqacOki2NVzjG9teB8Ir4vmASzal6T90w771C8mQKPNdZau');

-- --------------------------------------------------------
-- Indexes
-- --------------------------------------------------------

ALTER TABLE `admin_sessions`
  ADD PRIMARY KEY (`token_hash`),
  ADD KEY `user_id` (`user_id`);

ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

ALTER TABLE `company_profiles`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `inquiries`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `idempotency_key` (`idempotency_key`),
  ADD KEY `inquiries_status_recent` (`status`,`created_at`);

ALTER TABLE `inquiry_items`
  ADD PRIMARY KEY (`id`),
  ADD KEY `inquiry_id` (`inquiry_id`),
  ADD KEY `product_id` (`product_id`);

ALTER TABLE `portfolios`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `products`
  ADD PRIMARY KEY (`id`),
  ADD KEY `category_id` (`category_id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `username` (`username`);

-- --------------------------------------------------------
-- AUTO_INCREMENT
-- --------------------------------------------------------

ALTER TABLE `categories`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

ALTER TABLE `inquiries`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `inquiry_items`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=1;

ALTER TABLE `portfolios`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

ALTER TABLE `products`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

ALTER TABLE `users`
  MODIFY `id` int UNSIGNED NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

-- --------------------------------------------------------
-- Foreign Keys
-- --------------------------------------------------------

ALTER TABLE `admin_sessions`
  ADD CONSTRAINT `admin_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

ALTER TABLE `inquiry_items`
  ADD CONSTRAINT `inquiry_items_ibfk_1` FOREIGN KEY (`inquiry_id`) REFERENCES `inquiries` (`id`),
  ADD CONSTRAINT `inquiry_items_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`);

ALTER TABLE `products`
  ADD CONSTRAINT `products_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`);

COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
