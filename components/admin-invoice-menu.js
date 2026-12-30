"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Eye, Image as ImageIcon, MessageCircle } from "lucide-react";
import { ensureInvoiceNumberAction } from "@/lib/admin-actions";
import { money, normalizeWhatsappNumber } from "@/lib/format";
import { downloadInvoicePdf, downloadInvoicePng } from "@/lib/invoice-export";
import { InvoiceDocument } from "./invoice-document";

export function AdminInvoiceMenu({ entry, type, toolbar = false }) {
  const router = useRouter();
  const [invoiceMeta, setInvoiceMeta] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [pendingFormat, setPendingFormat] = useState(null);

  const label = type === "final" ? "INVOICE PELUNASAN (FINAL)" : type === "pelunasan" ? "INVOICE PELUNASAN" : "INVOICE DP";
  const hiddenId = `hidden-invoice-${entry.id}-${type}`;
  const phone = normalizeWhatsappNumber(String(entry.customer_phone || ""));
  const waTarget = phone ? (phone.startsWith("0") ? "62" + phone.slice(1) : phone.replace(/^\+/, "")) : "";
  const waHref = waTarget
    ? `https://wa.me/${waTarget}?text=${encodeURIComponent(
        `Halo ${entry.customer_name}, berikut informasi ${label} untuk pesanan #${entry.id} (Total: ${money(entry.total_amount)}${type === "dp" ? `, DP 20%: ${money(entry.dp_amount)}` : type === "pelunasan" ? `, Sisa: ${money(entry.remaining_amount)}` : ", Status: LUNAS"}). Terima kasih.`
      )}`
    : "";

  useEffect(() => {
    if (!pendingFormat || !invoiceMeta?.invoiceNumber) return;
    let cancelled = false;
    (async () => {
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const node = document.getElementById(hiddenId);
        if (pendingFormat === "pdf") await downloadInvoicePdf(node, type, invoiceMeta.invoiceNumber);
        else await downloadInvoicePng(node, type, invoiceMeta.invoiceNumber);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Gagal mengunduh invoice.");
      } finally {
        if (!cancelled) {
          router.refresh();
          setPendingFormat(null);
          setBusy("");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [pendingFormat, invoiceMeta, hiddenId, type, router]);

  async function startDownload(format) {
    if (busy) return;
    setError("");
    setBusy(format);
    try {
      const result = await ensureInvoiceNumberAction(entry.id, type, entry.pricing_revision);
      if (result.error) throw new Error(result.error);
      setInvoiceMeta(result);
      setPendingFormat(format);
    } catch (err) {
      setError(err?.message || "Gagal menyiapkan nomor invoice.");
      setBusy("");
    }
  }

  return <div className="invoice-menu-box">
    <div className="invoice-menu-head">
      <strong>{label}</strong>
      {invoiceMeta?.invoiceNumber && <span className="form-note">No: <strong>{invoiceMeta?.invoiceNumber}</strong></span>}
    </div>
    <div className="invoice-menu-actions">
      <button type="button" className="button primary" disabled={Boolean(busy)} onClick={() => startDownload("pdf")}>
        <Download size={16} aria-hidden="true" /> {busy === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
      </button>
      <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => startDownload("png")}>
        <ImageIcon size={16} aria-hidden="true" /> {busy === "png" ? "Menyiapkan PNG..." : "Unduh PNG"}
      </button>
      {!toolbar && <Link href={`/admin/rfq/${entry.id}/invoice?type=${type}`} className="button secondary">
        <Eye size={16} aria-hidden="true" /> Preview
      </Link>}
      {!toolbar && waHref && <a href={waHref} target="_blank" rel="noreferrer" className="button secondary">
        <MessageCircle size={16} aria-hidden="true" /> Bagikan WA
      </a>}
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}

    {invoiceMeta?.invoiceNumber && (
      <div className="invoice-offscreen" aria-hidden="true">
        <InvoiceDocument
          id={hiddenId}
          {...invoiceMeta.snapshot}
          type={type}
          invoiceNumber={invoiceMeta.invoiceNumber}
          invoiceIssuedAt={invoiceMeta.invoiceIssuedAt}
        />
      </div>
    )}
  </div>;
}
