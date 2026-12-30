CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS admin_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS company_profiles (
  id INT UNSIGNED PRIMARY KEY,
  company_name VARCHAR(150) NOT NULL,
  description TEXT NOT NULL,
  address VARCHAR(255) NOT NULL,
  maps_url VARCHAR(512) NOT NULL,
  email VARCHAR(100) NOT NULL,
  whatsapp_number VARCHAR(20) NOT NULL,
  opening_hours VARCHAR(80) NOT NULL DEFAULT '08.00–16.00',
  capacity TEXT NOT NULL,
  quality TEXT NOT NULL,
  about_content TEXT NULL,
  why_choose TEXT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  type ENUM('PRODUK','JASA') NOT NULL DEFAULT 'PRODUK',
  UNIQUE KEY categories_name_type_unique (name, type)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS products (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  category_id INT UNSIGNED NOT NULL,
  name VARCHAR(150) NOT NULL,
  type ENUM('PRODUK','JASA') NOT NULL DEFAULT 'PRODUK',
  surface ENUM('PLAIN','SERRATED') NULL,
  description TEXT NOT NULL,
  dimensions VARCHAR(100) NOT NULL DEFAULT '',
  bearing_bar VARCHAR(100) NOT NULL DEFAULT '',
  pitch VARCHAR(100) NOT NULL DEFAULT '',
  finishing VARCHAR(100) NOT NULL DEFAULT '',
  unit VARCHAR(32) NOT NULL,
  price_type ENUM('TETAP','CUSTOM') NOT NULL,
  base_price DECIMAL(15,2) NULL,
  stock_status ENUM('TERSEDIA','PRE_ORDER','HABIS') NOT NULL,
  image_url VARCHAR(255) NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS portfolios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_title VARCHAR(150) NOT NULL,
  client_name VARCHAR(100) NOT NULL DEFAULT '',
  location VARCHAR(150) NOT NULL DEFAULT '',
  completion_date DATE NULL,
  description TEXT NOT NULL,
  image_url VARCHAR(255) NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT FALSE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiries (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  customer_name VARCHAR(100) NOT NULL,
  customer_phone VARCHAR(20) NOT NULL,
  customer_email VARCHAR(150) NOT NULL DEFAULT '',
  shipping_address VARCHAR(255) NOT NULL,
  custom_notes TEXT NOT NULL,
  status ENUM('PERMINTAAN_MASUK','MENUNGGU_PEMBAYARAN_DP','PESANAN_DIKONFIRMASI','PROSES_PRODUKSI','MENUNGGU_PELUNASAN','SIAP_DIKIRIM_SELESAI','DITOLAK','DIBATALKAN') NOT NULL DEFAULT 'PERMINTAAN_MASUK',
  payment_status ENUM('BELUM_DIBAYAR','MENUNGGU_DP','DP_TERVERIFIKASI','MENUNGGU_PELUNASAN','LUNAS') NOT NULL DEFAULT 'BELUM_DIBAYAR',
  subtotal_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  additional_fee DECIMAL(15,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  dp_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  remaining_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  pricing_saved_at DATETIME NULL,
  pricing_revision INT UNSIGNED NOT NULL DEFAULT 0,
  invoice_number VARCHAR(32) NULL UNIQUE,
  invoice_issued_at DATETIME NULL,
  production_start_date DATE NULL,
  production_due_date DATE NULL,
  production_notes VARCHAR(1000) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  idempotency_key CHAR(36) NOT NULL UNIQUE,
  request_hash CHAR(64) NOT NULL,
  whatsapp_url TEXT,
  INDEX inquiries_status_recent (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_items (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inquiry_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT UNSIGNED NOT NULL,
  product_name_snapshot VARCHAR(150) NOT NULL,
  requested_quantity INT UNSIGNED NULL,
  requested_price DECIMAL(15,2) NULL,
  spec_snapshot VARCHAR(600) NOT NULL DEFAULT '',
  size_mode ENUM('STANDAR','CUSTOM') NOT NULL DEFAULT 'STANDAR',
  custom_length DECIMAL(10,2) NULL,
  custom_width DECIMAL(10,2) NULL,
  pricing_method ENUM('SATUAN','PER_M2') NOT NULL DEFAULT 'SATUAN',
  unit_price_snapshot DECIMAL(15,2) NULL,
  unit_snapshot VARCHAR(32) NOT NULL,
  item_notes TEXT NOT NULL,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id),
  FOREIGN KEY (product_id) REFERENCES products(id),
  CHECK (quantity > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_status_history (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inquiry_id INT UNSIGNED NOT NULL,
  from_status VARCHAR(32) NULL,
  to_status VARCHAR(32) NOT NULL,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(100) NOT NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX inquiry_history_recent (inquiry_id, created_at, id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_payments (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inquiry_id INT UNSIGNED NOT NULL,
  payment_stage ENUM('DP','PELUNASAN') NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(100) NOT NULL,
  note TEXT NOT NULL,
  verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX inquiry_payments_recent (inquiry_id, verified_at, id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_activities (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inquiry_id INT UNSIGNED NOT NULL,
  order_status VARCHAR(32) NOT NULL,
  activity_type VARCHAR(100) NOT NULL,
  note TEXT NOT NULL,
  actor_id INT UNSIGNED NULL,
  actor_name VARCHAR(100) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX inquiry_activities_recent (inquiry_id, created_at, id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_invoices (
  inquiry_id INT UNSIGNED NOT NULL,
  stage ENUM('dp','pelunasan','final') NOT NULL,
  revision INT UNSIGNED NOT NULL,
  number VARCHAR(64) NOT NULL UNIQUE,
  issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  snapshot JSON NOT NULL,
  PRIMARY KEY (inquiry_id, stage, revision),
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inquiry_refunds (
  inquiry_id INT UNSIGNED PRIMARY KEY,
  amount DECIMAL(15,2) NOT NULL,
  note VARCHAR(500) NOT NULL,
  actor_id INT UNSIGNED NULL,
  verified_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id),
  FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX refund_period (verified_at)
) ENGINE=InnoDB;
