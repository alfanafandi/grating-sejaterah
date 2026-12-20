import Link from "next/link";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/invoice-document";
import { InvoiceToolbar } from "@/components/invoice-print-actions";
import { requireAdmin } from "@/lib/auth";
import { profile } from "@/lib/catalog";
import { ensureInquiryInvoice, inquiry } from "@/lib/inquiries";

export const metadata = {
  title: "Cetak Invoice",
  robots: { index: false, follow: false },
};

export default async function InvoicePage({ params, searchParams }) {
  await requireAdmin();
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const query = await searchParams;
  const type = query?.type === "pelunasan" ? "pelunasan" : query?.type === "dp" ? "dp" : null;
  const entry = await inquiry(id);
  if (!entry) notFound();

  const validStage = (type === "dp" && entry.status === "MENUNGGU_PEMBAYARAN_DP") ||
    (type === "pelunasan" && entry.status === "MENUNGGU_PELUNASAN");

  if (!type || !validStage || !entry.pricing_saved_at || Number(entry.total_amount) <= 0) {
    return <section className="frame page-section">
      <div className="panel empty">
        <h1>Invoice tidak tersedia</h1>
        <p>Invoice DP hanya dapat dicetak pada tahap Menunggu Pembayaran DP, dan Invoice Pelunasan pada tahap Menunggu Pelunasan setelah harga disimpan.</p>
        <Link href={`/admin/rfq/${entry.id}`} className="button primary">Kembali ke Detail Pesanan</Link>
      </div>
    </section>;
  }

  const [{ invoiceNumber, invoiceIssuedAt }, company] = await Promise.all([
    ensureInquiryInvoice(entry.id),
    profile(),
  ]);

  const companyName = company?.company_name && company.company_name !== "UD Grating Sejahterah" ? company.company_name : "GRATING SEJAHTERA";
  const companyAddress = company?.address && company.address !== "Sidoarjo, Jawa Timur"
    ? company.address
    : "Jalan Ir Juanda, no.22, Utara Balai Desa Damarsi, Buduran, Sidoarjo, 61252";
  const bankInfo = process.env.PAYMENT_BANK_INFO || "";
  const docTitle = type === "dp" ? "Invoice Tagihan DP (20%)" : "Invoice Tagihan Pelunasan";

  return <div className="invoice-page-shell">
    <InvoiceToolbar
      backHref={`/admin/rfq/${entry.id}`}
      title={`${invoiceNumber} · ${docTitle}`}
      type={type}
      invoiceNumber={invoiceNumber}
    />
    <InvoiceDocument
      entry={entry}
      type={type}
      invoiceNumber={invoiceNumber}
      invoiceIssuedAt={invoiceIssuedAt}
      companyName={companyName}
      companyAddress={companyAddress}
      bankInfo={bankInfo}
    />
  </div>;
}
