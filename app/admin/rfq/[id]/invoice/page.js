import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/invoice-document";
import { InvoiceToolbar } from "@/components/invoice-print-actions";
import { requireAdmin } from "@/lib/auth";
import { profile } from "@/lib/catalog";
import { AdminInvoiceMenu } from "@/components/admin-invoice-menu";
import { business } from "@/lib/business";
import { issuedInvoice, invoiceStage, inquiry } from "@/lib/inquiries";

export const metadata = {
  title: "Cetak Invoice",
  robots: { index: false, follow: false },
};

export default async function InvoicePage({ params, searchParams }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const query = await searchParams;
  const type = query?.type === "final" ? "final" : query?.type === "pelunasan" ? "pelunasan" : query?.type === "dp" ? "dp" : null;
  const entry = await inquiry(id);
  if (!entry) notFound();

  const revision = query?.revision === undefined ? entry.pricing_revision : Number(query.revision);
  if (!type || !Number.isInteger(revision) || revision < 0) notFound();
  const record = await issuedInvoice(entry.id, type, revision);
  const stageReady = entry.status === invoiceStage(type) && (type !== "final" || entry.payment_status === "LUNAS");
  if (!record && (revision !== entry.pricing_revision || !stageReady || !entry.pricing_saved_at || Number(entry.total_amount) <= 0)) {
    return <section className="frame page-section">
      <div className="panel empty">
        <h1>Invoice tidak tersedia</h1>
        <p>Invoice DP hanya dapat dicetak pada tahap Menunggu Pembayaran DP, Invoice Tagihan Pelunasan pada tahap Menunggu Pelunasan, dan Invoice Final setelah pesanan selesai dan berstatus Lunas.</p>
        <Link href={`/admin/rfq/${entry.id}`} className="button primary">Kembali ke Detail Pesanan</Link>
      </div>
    </section>;
  }

  const company = business(await profile());
  const snapshot = record?.snapshot || { entry, companyName: company.name, companyAddress: company.address, bankInfo: process.env.PAYMENT_BANK_INFO || "" };
  const backHref = "/admin/rfq/" + entry.id;
  return <div className="invoice-page-shell">
    {record ? <InvoiceToolbar backHref={backHref} title={record.invoiceNumber} type={type} invoiceNumber={record.invoiceNumber} />
      : <div className="invoice-toolbar">
          <Link href={backHref} className="text-link">Kembali ke detail pesanan</Link>
          <p>Pratinjau draf. Unduhan pertama menerbitkan nomor dan menyimpan salinan invoice.</p>
          <AdminInvoiceMenu entry={entry} type={type} toolbar />
        </div>}
    <div className="invoice-scroll" role="region" aria-label="Pratinjau invoice" tabIndex={0}>
      <InvoiceDocument {...snapshot} type={type} invoiceNumber={record?.invoiceNumber || "DRAF"} invoiceIssuedAt={record?.invoiceIssuedAt} />
    </div>
  </div>;
}
