"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Download, Image as ImageIcon, Printer } from "lucide-react";
import { downloadInvoicePdf, downloadInvoicePng } from "@/lib/invoice-export";

export function InvoiceToolbar({ backHref, title, type, invoiceNumber, targetId = "invoice-sheet-root" }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function handleExport(format) {
    if (busy) return;
    setBusy(format);
    setError("");
    try {
      const node = document.getElementById(targetId);
      if (format === "pdf") await downloadInvoicePdf(node, type, invoiceNumber);
      else await downloadInvoicePng(node, type, invoiceNumber);
    } catch (err) {
      setError(err?.message || "Gagal mengekspor invoice. Silakan coba lagi.");
    } finally {
      setBusy("");
    }
  }

  return <div className="invoice-toolbar" role="region" aria-label="Kontrol unduh dan cetak invoice">
    <div className="invoice-toolbar-inner">
      <Link href={backHref} className="button secondary">
        <ArrowLeft size={16} aria-hidden="true" /> Kembali ke Detail Pesanan
      </Link>
      <div className="invoice-toolbar-right">
        <span className="invoice-toolbar-title">{title}</span>
        <div className="invoice-toolbar-actions">
          <button type="button" className="button primary" disabled={Boolean(busy)} onClick={() => handleExport("pdf")}>
            <Download size={16} aria-hidden="true" /> {busy === "pdf" ? "Menyiapkan PDF..." : "Unduh PDF"}
          </button>
          <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => handleExport("png")}>
            <ImageIcon size={16} aria-hidden="true" /> {busy === "png" ? "Menyiapkan PNG..." : "Unduh PNG"}
          </button>
          <button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Cetak
          </button>
        </div>
      </div>
    </div>
    {error && <p className="form-error invoice-toolbar-error" role="alert">{error}</p>}
  </div>;
}
