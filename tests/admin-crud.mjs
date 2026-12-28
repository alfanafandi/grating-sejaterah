// Child of verify-local.mjs only. Check the temporary instance before any writes.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import { db, one, rows, connectionOptions, databaseName } from "../lib/db.mjs";
import { product, products, profile, project, projects } from "../lib/catalog.js";
import { readPhoto } from "../lib/uploads.js";

const data = process.argv[2];
assert.ok(data, "Jalankan melalui tests/verify-local.mjs");
const dir = path.dirname(data);
assert.equal(path.dirname(dir), path.resolve(os.tmpdir()));
assert.match(path.basename(dir), /^gs-audit-\w+$/);
assert.equal(data, path.join(dir, "data"));
assert.equal(process.env.UPLOAD_DIR, path.join(dir, "media"));
assert.ok(!process.env.VERCEL && !process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID);
assert.equal(connectionOptions.host, "127.0.0.1");
assert.ok(connectionOptions.port >= 34500 && connectionOptions.port < 42500);
assert.equal(databaseName, "audit_gs");

// Only replace Next's request context and navigation. Authentication uses real sessions.
const mocks = {
  "next/headers": `const jar = new Map();
    export const cookies = async () => ({
      get: key => jar.get(key), set: (key, value) => jar.set(key, { value }), delete: key => jar.delete(key)
    });`,
  "next/navigation": `export function redirect(location) {
    throw Object.assign(new Error("redirect"), { location });
  }`,
  "next/cache": "export function revalidatePath() {}",
};
registerHooks({
  resolve(specifier, context, next) {
    if (Object.hasOwn(mocks, specifier)) {
      return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(mocks[specifier]) };
    }
    if (context.parentURL === new URL("../lib/admin-actions.js", import.meta.url).href &&
        specifier.startsWith("./") && !path.extname(specifier)) specifier += ".js";
    return next(specifier, context);
  },
});
const { signIn, signOut, saveContent, removeContent } = await import("../lib/admin-actions.js");

function form(fields) {
  const result = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value != null) result.set(key, value);
  return result;
}

async function redirected(action, location) {
  await assert.rejects(action.then(result => assert.fail(result?.error || "Pengalihan tidak terjadi")), { location });
}

const save = (section, id, fields) =>
  redirected(saveContent(section, id, {}, form(fields)), "/admin/" + section);
const remove = (section, id) => redirected(removeContent(section, id, {}), "/admin/" + section);
const photo = url => readPhoto(path.basename(url));

try {
  assert.equal(path.resolve((await one("SELECT @@datadir AS dir")).dir), data);
  await redirected(saveContent("profil", 1, {}, form({})), "/admin/login");
  await redirected(signIn({}, form({
    username: process.env.ADMIN_USERNAME, password: process.env.ADMIN_PASSWORD,
  })), "/admin");

  const company = { ...await profile(), opening_hours: "07.30–14.00", whatsapp_number: "+6280000000000" };
  assert.ok((await saveContent("profil", 1, {}, form(company))).message);
  const invalid = await saveContent("profil", 1, {}, form({ ...company, whatsapp_number: "0812" }));
  assert.match(invalid.error, /WhatsApp/);
  const saved = await profile();
  assert.equal(saved.opening_hours, company.opening_hours);
  assert.equal(saved.whatsapp_number, "6280000000000");

  const image = new File([readFileSync("docs/bukti-implementasi/01-katalog.png")], "uji.png", { type: "image/png" });
  for (const type of ["PRODUK", "JASA"]) {
    const goods = type === "PRODUK";
    const fields = {
      type, name: "Audit " + type, description: "Uji katalog", unit: goods ? "lembar" : "jam",
      surface: "PLAIN", price_type: goods ? "TETAP" : "CUSTOM", base_price: "12500,50",
      stock_status: "TERSEDIA", is_active: "on",
    };
    await save("produk", null, { ...fields, image });
    const item = (await products()).find(row => row.name === fields.name);
    assert.ok(item);
    assert.equal(item.category_type, type);
    assert.equal(item.type, type);
    assert.equal(item.surface, goods ? "PLAIN" : null);
    assert.equal(item.base_price, goods ? "12500.50" : null);
    assert.ok(await photo(item.image_url));
    await save("produk", item.id, { ...fields, stock_status: "PRE_ORDER", image });
    const edited = await product(item.id);
    assert.equal(edited.stock_status, "PRE_ORDER");
    assert.notEqual(edited.image_url, item.image_url);
    assert.equal(await photo(item.image_url), null);
    await remove("produk", item.id);
    assert.equal(await product(item.id), undefined);
    assert.equal((await product(item.id, true)).is_active, 0);
    assert.ok(await photo(edited.image_url));
    // Release explicit IDs 9 and 10 for verify-local's browser fixtures.
    await rows("DELETE FROM products WHERE id = ? AND is_active = FALSE", [item.id]);
  }

  const draft = { project_title: "Audit galeri", description: "Proyek uji", completion_date: "2024-02-29" };
  await save("portofolio", null, { ...draft, image });
  const entry = (await projects(true)).find(row => row.project_title === draft.project_title);
  assert.ok(entry && await photo(entry.image_url));
  assert.equal(await project(entry.id), undefined);
  await save("portofolio", entry.id, { ...draft, is_published: "on", location: "Sidoarjo" });
  const published = await project(entry.id);
  assert.equal(published.location, "Sidoarjo");
  assert.equal(published.completion_date, draft.completion_date);
  assert.equal(published.image_url, entry.image_url);
  await save("portofolio", entry.id, { ...draft, image });
  assert.equal(await project(entry.id), undefined);
  const replaced = await project(entry.id, true);
  assert.equal(await photo(entry.image_url), null);
  assert.ok(await photo(replaced.image_url));
  await remove("portofolio", entry.id);
  assert.equal(await project(entry.id, true), undefined);
  assert.equal(await photo(replaced.image_url), null);
  await redirected(signOut(), "/admin/login");
  await redirected(removeContent("produk", 1, {}), "/admin/login");
} finally {
  await db.end();
}
