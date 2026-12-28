// Run under vercel env run. Only read metadata and public profile readiness.
import mysql from "mysql2/promise";
import { connectionOptions, databaseName } from "../lib/db.mjs";
import { salesNumber } from "../lib/business.js";

const env = process.env;
const configured = ["DB_HOST", "DB_USER", "DB_NAME", "DB_PASSWORD"].every(k => env[k]?.trim());
console.log({ configured, tls: !!connectionOptions.ssl, demo: env.DEMO_MODE === "1",
  paymentInfo: !!env.PAYMENT_BANK_INFO?.trim(), blob: !!(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID) });
if (!configured || !connectionOptions.ssl) {
  console.error("Skipped database inspection. Explicit credentials and TLS required.");
  process.exitCode = 1;
} else {
  let connection;
  try {
    connection = await mysql.createConnection({ ...connectionOptions, database: databaseName, connectTimeout: 10000 });
    const [columns] = await connection.execute(
      "SELECT TABLE_NAME AS t, COLUMN_NAME AS c, CHARACTER_MAXIMUM_LENGTH AS len FROM information_schema.columns WHERE table_schema = DATABASE()");
    const missing = ["company_profiles.opening_hours", "inquiries.pricing_revision",
      "inquiry_items.requested_quantity", "inquiry_items.requested_price",
      "inquiry_invoices.inquiry_id", "inquiry_refunds.inquiry_id"].filter(key => !columns.some(row => row.t + "." + row.c === key));
    if (!columns.some(row => row.t === "inquiry_items" && row.c === "spec_snapshot" && row.len >= 600))
      missing.push("inquiry_items.spec_snapshot(600)");
    const [[profile]] = await connection.execute("SELECT whatsapp_number, maps_url FROM company_profiles WHERE id=1");
    const phone = salesNumber(profile?.whatsapp_number);
    console.log({ missing, validProfilePhone: !!profile?.whatsapp_number && !!phone,
      mapsUrl: /^https:\/\//.test(profile?.maps_url || "") });
    if (missing.length || !phone || env.DEMO_MODE === "1") process.exitCode = 1;
  } catch (err) {
    console.error("Database check failed", err.code || "unknown");
    process.exitCode = 1;
  } finally {
    await connection?.end();
  }
}
