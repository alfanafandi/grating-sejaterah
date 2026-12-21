import Link from "next/link";
import { Box, ClipboardList, Images } from "lucide-react";
import { AdminForm } from "./admin-form";
import { AdminOrderWorkspace } from "./admin-order-workspace";
import { CustomSelect } from "./custom-select";
import { PaymentStatusBadge } from "./order-progress";
import { Photo } from "./catalog";
import { RichTextEditor } from "./rich-text-editor";
import { defaultAboutText, parseAdvantages } from "@/lib/about-defaults";
import { normalizeToEditorHtml } from "@/lib/rich-text";
import { products, profile, projects } from "@/lib/catalog";
import { one } from "@/lib/db.mjs";
import { date, money, price, statuses, stockLabels } from "@/lib/format";
import { inquiries } from "@/lib/inquiries";
import { statusBadgeTone } from "@/lib/order-status";
import { removeContent, saveContent } from "@/lib/admin-actions";

export const contentLabels = { produk: "Produk & jasa", portofolio: "Portofolio" };
const contentSingular = { produk: "produk atau jasa", portofolio: "proyek" };

export function Status({ value }) {
  return <span className={"stock " + statusBadgeTone(value)}>{statuses[value] || value}</span>;
}

function AdminTable({ columns, children }) {
  return <div className="table-wrap"><table className="data-table" role="table">
    <thead role="rowgroup"><tr role="row">{columns.map((column) => <th key={column} scope="col" role="columnheader">{column}</th>)}</tr></thead>
    <tbody role="rowgroup">{children}</tbody>
  </table></div>;
}

function Cell({ label, children, wide = false }) {
  return <td role="cell" className={wide ? "mobile-wide" : undefined}>
    {label && <span className="cell-label" aria-hidden="true">{label}</span>}
    {children}
  </td>;
}

export function InquiryTable({ entries }) {
  if (!entries.length) return <div className="empty"><p>Belum ada permintaan penawaran.</p></div>;
  return <AdminTable columns={["ID", "Pelanggan", "Tanggal", "Status", "Pembayaran", "Tindakan"]}>
    {entries.map((entry) => <tr key={entry.id} role="row">
      <Cell label="ID">#{entry.id}</Cell>
      <Cell label="Pelanggan">{entry.customer_name}</Cell>
      <Cell label="Tanggal">{date(entry.created_at)}</Cell>
      <Cell label="Status"><Status value={entry.status} /></Cell>
      <Cell label="Pembayaran"><PaymentStatusBadge status={entry.payment_status} /></Cell>
      <Cell wide><Link className="text-link table-action" href={"/admin/rfq/" + entry.id}>Lihat detail</Link></Cell>
    </tr>)}
  </AdminTable>;
}

export async function Dashboard() {
  const [metrics, recent] = await Promise.all([
    one("SELECT (SELECT COUNT(*) FROM inquiries WHERE status = 'PERMINTAAN_MASUK') AS pending, (SELECT COUNT(*) FROM products WHERE is_active = TRUE) AS products, (SELECT COUNT(*) FROM portfolios WHERE is_published = TRUE) AS projects"),
    inquiries(null, true),
  ]);
  const cards = [
    ["Permintaan masuk", metrics.pending, ClipboardList, "/admin/rfq?status=PERMINTAAN_MASUK"],
    ["Produk aktif", metrics.products, Box, "/admin/produk"],
    ["Proyek terbit", metrics.projects, Images, "/admin/portofolio"],
  ];
  return <>
    <div className="admin-heading"><h1>Ringkasan bengkel</h1>
      <Link className="button primary" href="/admin/produk/baru">Tambah produk</Link></div>
    <div className="metrics">{cards.map(([label, value, Icon, href]) => <Link className="metric" href={href} key={href}>
      <div className="metric-icon"><Icon size={20} /></div><div><span>{label}</span><strong>{value}</strong></div>
    </Link>)}</div>
    <div className="panel admin-table">
      <div className="section-title"><h2>Permintaan terbaru</h2><Link href="/admin/rfq" className="button secondary">Lihat semua RFQ</Link></div>
      <InquiryTable entries={recent} />
    </div>
  </>;
}

export async function InquiryList({ status }) {
  const selected = typeof status === "string" && Object.hasOwn(statuses, status) ? status : "";
  const entries = await inquiries(selected);
  return <>
    <div className="admin-heading"><div><h1>Permintaan penawaran</h1><p>Buka rincian pesanan dan perbarui status tindak lanjut.</p></div></div>
    <div className="panel admin-table">
      <form className="table-filter" action="/admin/rfq">
        <CustomSelect label="Status" name="status" defaultValue={selected} className="table-filter-select" options={[["", "Semua status"], ...Object.entries(statuses)]} />
        <button className="button secondary">Terapkan</button>
      </form>
      <InquiryTable entries={entries} />
    </div>
  </>;
}

export async function InquiryDetail({ entry }) {
  const company = await profile();
  const companyName = company?.company_name && company.company_name !== "UD Grating Sejahterah" ? company.company_name : "GRATING SEJAHTERA";
  const companyAddress = company?.address && company.address !== "Sidoarjo, Jawa Timur"
    ? company.address
    : "Jalan Ir Juanda, no.22, Utara Balai Desa Damarsi, Buduran, Sidoarjo, 61252";
  const bankInfo = process.env.PAYMENT_BANK_INFO || "";
  return <>
    <Link className="text-link breadcrumb" href="/admin/rfq">Kembali ke daftar RFQ</Link>
    <div className="admin-heading">
      <div><h1>Permintaan #{entry.id}</h1><p>Diajukan {date(entry.created_at)}{entry.invoice_number ? ` · No. Invoice: ${entry.invoice_number}` : ""}</p></div>
      <div className="admin-heading-badges">
        <Status value={entry.status} />
        <PaymentStatusBadge status={entry.payment_status} />
      </div>
    </div>

    <section className="panel order-compact-bar" aria-label="Ringkasan Pesanan">
      <div className="order-compact-item"><span>Pelanggan</span><strong>{entry.customer_name}</strong></div>
      <div className="order-compact-item"><span>WhatsApp</span><strong>{entry.customer_phone}</strong></div>
      <div className="order-compact-item"><span>Total Item</span><strong>{entry.items.length} jenis produk</strong></div>
      <div className="order-compact-item"><span>Total Harga</span><strong>{Number(entry.total_amount) > 0 ? money(entry.total_amount) : "Belum ditentukan"}</strong></div>
    </section>

    <AdminOrderWorkspace entry={entry} companyName={companyName} companyAddress={companyAddress} bankInfo={bankInfo} />
  </>;
}

export async function ContentList({ section }) {
  const entries = await ({ produk: () => products(true), portofolio: () => projects(true) }[section])();
  const singular = contentSingular[section];

  if (section === "produk") {
    const productItems = entries.filter((entry) => entry.type !== "JASA");
    const serviceItems = entries.filter((entry) => entry.type === "JASA");
    const groups = [
      ["Produk", productItems, "Belum ada produk."],
      ["Jasa", serviceItems, "Belum ada jasa."],
    ];
    return <>
      <div className="admin-heading admin-heading-plain"><h1>{contentLabels[section]}</h1><Link className="button primary" href="/admin/produk/baru">Tambah {singular}</Link></div>
      <div className="admin-catalog-groups">
        {groups.map(([title, items, emptyText]) => (
          <section key={title} className="admin-catalog-group" aria-label={title}>
            <h2>{title} <span className="section-count">{items.length} item</span></h2>
            {items.length ? <AdminTable columns={["Nama", "Harga", "Ketersediaan", "Tindakan"]}>
              {items.map((entry) => <tr key={entry.id} role="row">
                <Cell label="Nama" wide>{entry.name}</Cell>
                <Cell label="Harga">{price(entry)}</Cell>
                <Cell label="Ketersediaan">{entry.is_active ? stockLabels[entry.stock_status] : "Nonaktif"}</Cell>
                <Cell wide><Link className="text-link table-action" href={"/admin/produk/" + entry.id}>Edit</Link></Cell>
              </tr>)}
            </AdminTable> : <p className="admin-empty-line">{emptyText}</p>}
          </section>
        ))}
      </div>
    </>;
  }

  return <>
    <div className="admin-heading"><h1>{contentLabels[section]}</h1><Link className="button primary" href={"/admin/" + section + "/baru"}>Tambah {singular}</Link></div>
    <div className="panel admin-table">
      {entries.length ? <AdminTable columns={["Nama", "Publikasi", "Tindakan"]}>
        {entries.map((entry) => <tr key={entry.id} role="row">
          <Cell label="Nama">{entry.project_title}</Cell>
          <Cell label="Publikasi">{entry.is_published ? "Terbit" : "Draf"}</Cell>
          <Cell wide><Link className="text-link table-action" href={"/admin/" + section + "/" + entry.id}>Edit</Link></Cell>
        </tr>)}
      </AdminTable> : <div className="empty"><p>Belum ada {singular}.</p></div>}
    </div>
  </>;
}

function Input({ field, label, entry, max = 100, required = false, type = "text", ...rest }) {
  return <label>{label}<input name={field} type={type} defaultValue={entry?.[field] ?? ""} maxLength={max} required={required} {...rest} /></label>;
}

function TextArea({ field, label, entry, max = 3000, required = false, rows = 3, hint = "" }) {
  return <label>{label}<textarea name={field} rows={rows} defaultValue={entry?.[field] || ""} maxLength={max} required={required} />{hint && <span>{hint}</span>}</label>;
}

function Select({ field, label, entry, options, initial = "" }) {
  return <CustomSelect label={label} name={field} defaultValue={entry?.[field] ?? initial} options={options} />;
}

function ProductFields({ entry }) {
  return <>
    <Input field="name" label="Nama produk atau jasa" entry={entry} max={150} required />
    <TextArea field="description" label="Deskripsi" entry={entry} required />
    <div className="field-grid">
      <Select field="type" label="Kategori" entry={entry} initial="PRODUK" options={[["PRODUK", "Produk"], ["JASA", "Jasa"]]} />
      <Select field="surface" label="Tipe permukaan" entry={entry} options={[["", "Tidak berlaku"], ["PLAIN", "Polos"], ["SERRATED", "Bergerigi"]]} />
      <Input field="dimensions" label="Dimensi" entry={entry} placeholder="Contoh 1.000 × 1.000 mm" />
      <Input field="bearing_bar" label="Bearing bar" entry={entry} />
      <Input field="pitch" label="Pitch" entry={entry} />
      <Input field="finishing" label="Finishing" entry={entry} />
      <Input field="unit" label="Satuan jual" entry={entry} max={32} required placeholder="Contoh lembar" />
      <Select field="price_type" label="Jenis harga" entry={entry} initial="CUSTOM" options={[["CUSTOM", "Sesuai penawaran"], ["TETAP", "Harga tetap"]]} />
      <Input field="base_price" label="Harga tetap (Rp)" entry={entry} type="number" min="0" max="9999999999999.99" step="0.01" />
      <Select field="stock_status" label="Status ketersediaan" entry={entry} initial="TERSEDIA" options={Object.entries(stockLabels)} />
    </div>
  </>;
}

function ProjectFields({ entry }) {
  return <>
    <Input field="project_title" label="Judul proyek" entry={entry} max={150} required />
    <TextArea field="description" label="Deskripsi pekerjaan" entry={entry} required />
    <div className="field-grid">
      <Input field="location" label="Lokasi" entry={entry} max={150} />
      <Input field="client_name" label="Nama klien (jika diizinkan)" entry={entry} />
      <Input field="completion_date" label="Tanggal selesai" entry={entry} type="date" />
    </div>
  </>;
}

export async function ContentEdit({ section, entry }) {
  const singular = contentSingular[section];
  const sideControls = <>
    {entry?.image_url && <Photo source={entry.image_url} alt="Foto saat ini" className="edit-preview" sizes="(max-width: 1050px) 100vw, 320px" />}
    <label>{entry?.image_url ? "Ganti foto" : "Unggah foto"}<input name="image" type="file" accept="image/png,image/jpeg" /><span>JPEG atau PNG, maksimum 2 MB.</span></label>
    {section === "produk" && <label className="check-field"><input type="checkbox" name="is_active" defaultChecked={entry ? Boolean(entry.is_active) : true} /> Tampilkan di katalog</label>}
    {section === "portofolio" && <label className="check-field"><input type="checkbox" name="is_published" defaultChecked={Boolean(entry?.is_published)} /> Publikasikan di galeri</label>}
  </>;
  return <>
    <Link className="text-link breadcrumb" href={"/admin/" + section}>Kembali ke {contentLabels[section].toLowerCase()}</Link>
    <div className="admin-heading"><h1>{entry ? "Edit " : "Tambah "}{singular}</h1></div>
    <section className="panel edit-panel edit-panel-split">
      <AdminForm className="form-panel edit-form-contents" action={saveContent.bind(null, section, entry?.id ?? null)} side={sideControls} submit="Simpan perubahan">
        {section === "produk" && <ProductFields entry={entry} />}
        {section === "portofolio" && <ProjectFields entry={entry} />}
      </AdminForm>
      {entry && (section !== "produk" || Boolean(entry.is_active)) && <AdminForm className="remove-form" action={removeContent.bind(null, section, entry.id)} submit={section === "produk" ? "Nonaktifkan produk" : "Hapus " + singular}
        confirmText={section === "produk" ? "Nonaktifkan produk ini dari katalog?" : "Hapus " + singular + " ini?"} />}
    </section>
  </>;
}

export function ProfileEdit({ entry }) {
  const initialAboutHtml = normalizeToEditorHtml(entry?.about_content?.trim() || defaultAboutText);
  const advantages = parseAdvantages(entry?.why_choose || "");
  const points = Array.from({ length: 5 }, (_, index) => advantages[index] || { title: "", description: "" });

  return <>
    <div className="admin-heading"><h1>Profil usaha</h1></div>
    <section className="panel edit-panel">
      <AdminForm className="form-panel" action={saveContent.bind(null, "profil", 1)} submit="Simpan profil">
        <Input field="company_name" label="Nama usaha" entry={entry} max={150} required />
        <TextArea field="description" label="Profil, sejarah, visi dan misi (ringkasan beranda)" entry={entry} max={5000} required />

        <div className="admin-group">
          <span id="about-editor-label" className="admin-group-title">Tentang Kami (halaman profil)</span>
          <RichTextEditor name="about_content" initialValue={initialAboutHtml} labelId="about-editor-label" />
        </div>

        <fieldset className="admin-group">
          <legend className="admin-group-title">Mengapa Memilih Steel Grating Kami?</legend>
          {points.map((point, index) => (
            <div key={index} className="admin-subcard">
              <strong className="admin-subcard-title">Poin {index + 1}</strong>
              <label>
                Judul poin
                <input name={`why_title_${index}`} type="text" defaultValue={point.title} maxLength={120} />
              </label>
              <label>
                Deskripsi
                <textarea name={`why_desc_${index}`} rows={2} defaultValue={point.description} maxLength={600} />
              </label>
            </div>
          ))}
        </fieldset>

        <Input field="address" label="Alamat workshop" entry={entry} max={255} required />
        <div className="field-grid">
          <Input field="whatsapp_number" label="WhatsApp publik (format internasional)" entry={entry} max={20} type="tel" />
          <Input field="email" label="Email resmi" entry={entry} type="email" />
        </div>
        <Input field="maps_url" label="Tautan Google Maps" entry={entry} max={512} type="url" />
        <TextArea field="capacity" label="Kapasitas bengkel" entry={entry} />
        <TextArea field="quality" label="Mutu dan legalitas" entry={entry} />
      </AdminForm>
    </section>
  </>;
}
