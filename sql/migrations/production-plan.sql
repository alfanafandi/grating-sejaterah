-- Allow retries after setup or a partial migration.
SET @plan_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'inquiries' AND column_name = 'production_start_date'
), 'DO 0', 'ALTER TABLE inquiries ADD COLUMN production_start_date DATE NULL');
PREPARE plan_stmt FROM @plan_sql;
EXECUTE plan_stmt;
DEALLOCATE PREPARE plan_stmt;

SET @plan_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'inquiries' AND column_name = 'production_due_date'
), 'DO 0', 'ALTER TABLE inquiries ADD COLUMN production_due_date DATE NULL');
PREPARE plan_stmt FROM @plan_sql;
EXECUTE plan_stmt;
DEALLOCATE PREPARE plan_stmt;

SET @plan_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'inquiries' AND column_name = 'production_notes'
), 'DO 0', 'ALTER TABLE inquiries ADD COLUMN production_notes VARCHAR(1000) NULL');
PREPARE plan_stmt FROM @plan_sql;
EXECUTE plan_stmt;
DEALLOCATE PREPARE plan_stmt;
