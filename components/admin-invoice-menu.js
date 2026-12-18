"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Eye, Image as ImageIcon } from "lucide-react";
import { ensureInvoiceNumberAction } from "@/lib/admin-actions";
import { downloadInvoicePdf, downloadInvoicePng } from "@/lib/invoice-export";
import { InvoiceDocument } from "./invoice-document";

export function AdminInvoiceMenu({ entry, type, companyName, companyAddress, bankInfo }) {
  const [invoiceMeta, setInvoiceMeta] = useState({
    number: entry.invoice_number || "",
    issuedAt: entry.invoice_issued_at || new Date().toISOString(),
  });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [pendingFormat, setPendingFormat] = useState(null);

  const label = type === "pelunasan" ? "INVOICE PELUNASAN" : "INVOICE DP";
  const hiddenId = `hidden-invoice-${entry.id}-${type}`;

  useEffect(() => {
    if (!pendingFormat || !invoiceMeta.number) return;
    let cancelled = false;
    (async () => {
      try {
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const node = document.getElementById(hiddenId);
        if (pendingFormat === "pdf") await downloadInvoicePdf(node, type, invoiceMeta.number);
        else await downloadInvoicePng(node, type, invoiceMeta.number);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Gagal mengunduh invoice.");
      } finally {
        if (!cancelled) {
          setPendingFormat(null);
          setBusy("");
        }
      }
    })();
    return () => { cancelled = true; };
  }, [pendingFormat, invoiceMeta.number, hiddenId, type]);

  async function startDownload(format) {
    if (busy) return;
    setError("");
    setBusy(format);
    try {
      if (!invoiceMeta.number) {
        const res = await ensureInvoiceNumberAction(entry.id);
        if (res?.error) {
          setError(res.error);
          setBusy("");
          return;
        }
        setInvoiceMeta({ number: res.invoiceNumber, issuedAt: res.invoiceIssuedAt || new Date().toISOString() });
      }
      setPendingFormat(format);
    } catch (err) {
      setError(err?.message || "Gagal menyiapkan nomor invoice.");
      setBusy("");
    }
  }

  return <div className="invoice-menu-box">
    <div className="invoice-menu-head">
      <strong>{label}</strong>
      {invoiceMeta.number && <span className="form-note">No: <strong>{invoiceMeta.number}</strong></span>}
    </div>
    <div className="invoice-menu-actions">
      <button type="button" className="button primary" disabled={Boolean(busy)} onClick={() => startDownload("pdf")}>
        <Download size={16} aria-hidden="true" /> {busy === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
      </button>
      <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => startDownload("png")}>
        <ImageIcon size={16} aria-hidden="true" /> {busy === "png" ? "Menyiapkan PNG..." : "Unduh PNG"}
      </button>
      <Link href={`/admin/rfq/${entry.id}/invoice?type=${type}`} className="button secondary">
        <Eye size={16} aria-hidden="true" /> Preview
      </Link>
    </div>
    {error && <p className="form-error" role="alert">{error}</p>}

    {invoiceMeta.number && (
      <div className="invoice-offscreen" aria-hidden="true">
        <InvoiceDocument
          id={hiddenId}
          entry={entry}
          type={type}
          invoiceNumber={invoiceMeta.number}
          invoiceIssuedAt={invoiceMeta.issuedAt}
          companyName={companyName}
          companyAddress={companyAddress}
          bankInfo={bankInfo}
        />
      </div>
    )}
  </div>;
}
