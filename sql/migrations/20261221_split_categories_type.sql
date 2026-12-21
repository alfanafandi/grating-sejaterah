ALTER TABLE categories
  ADD COLUMN type ENUM('PRODUK','JASA') NOT NULL DEFAULT 'PRODUK' AFTER name;

ALTER TABLE categories
  DROP INDEX name,
  ADD UNIQUE KEY categories_name_type_unique (name, type);

UPDATE categories c
SET c.type = 'JASA'
WHERE EXISTS (
  SELECT 1 FROM products p
  WHERE p.category_id = c.id AND p.type = 'JASA'
)
AND NOT EXISTS (
  SELECT 1 FROM products p
  WHERE p.category_id = c.id AND p.type = 'PRODUK'
);
