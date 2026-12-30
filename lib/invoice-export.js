"use client";

import { toBlob, toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const A4_PIXEL_RATIO = 2480 / A4_WIDTH_PX; // ~3.1234 => 2480 x 3508 px (300 DPI A4)

export function invoiceFilename(type, invoiceNumber, ext) {
  const prefix = type === "final" ? "Invoice_Final" : type === "pelunasan" ? "Invoice_Pelunasan" : "Invoice_DP";
  const code = String(invoiceNumber || "001")
    .replace(/^GS\/INV\//, "GS-")
    .replace(/[^a-zA-Z0-9_-]+/g, "-");
  return `${prefix}_${code}.${ext}`;
}

export async function waitForAssets(node, timeout = 8000) {
  let timer;
  const load = async () => {
    await document.fonts?.ready;
    await Promise.all([...node.querySelectorAll("img")].map(async img => {
      if (!img.complete) await img.decode();
      if (!img.naturalWidth) throw new Error("Logo invoice gagal dimuat. Muat ulang dan coba lagi.");
    }));
  };
  try {
    await Promise.race([load(), new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("Waktu pemuatan aset invoice habis. Silakan coba lagi.")), timeout);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function renderSheet(node, render = toPng) {
  await waitForAssets(node);
  const width = A4_WIDTH_PX;
  const height = Math.max(A4_HEIGHT_PX, Math.ceil(node.scrollHeight));
  const image = await render(node, {
    backgroundColor: "#ffffff",
    width,
    height,
    pixelRatio: Math.min(A4_PIXEL_RATIO, 15000 / height),
    style: {
      width: `${width}px`,
      minHeight: `${A4_HEIGHT_PX}px`,
      margin: "0",
      boxShadow: "none",
    },
  });
  if (!image) throw new Error("Gambar invoice tidak dapat dibuat.");
  return { image, height };
}

function triggerDownload(url, filename) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function downloadInvoicePng(node, type, invoiceNumber) {
  if (!node) throw new Error("Elemen invoice tidak ditemukan.");
  const { image } = await renderSheet(node, toBlob);
  const url = URL.createObjectURL(image);
  try {
    triggerDownload(url, invoiceFilename(type, invoiceNumber, "png"));
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}

export async function downloadInvoicePdf(node, type, invoiceNumber) {
  if (!node) throw new Error("Elemen invoice tidak ditemukan.");
  await waitForAssets(node);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const host = document.createElement("div");
  host.className = "invoice-offscreen";
  host.setAttribute("aria-hidden", "true");
  document.body.append(host);
  try {
    const sheet = node.cloneNode(true);
    sheet.removeAttribute("id");
    sheet.style.minHeight = "0";
    host.append(sheet);
    const table = sheet.querySelector(".invoice-ref-table");
    const body = table.tBodies[0];
    const blocks = [...body.rows];
    const totals = table.tBodies[1];
    const tail = [...sheet.children].slice([...sheet.children].indexOf(table.parentElement) + 1);
    for (const element of [...blocks, totals, ...tail]) element.remove();

    let page = 0;
    async function flush() {
      const { image, height } = await renderSheet(sheet);
      if (page++) pdf.addPage();
      // An unusually tall single row is scaled intact instead of split.
      const width = 210 * A4_HEIGHT_PX / height;
      pdf.addImage(image, "PNG", (210 - width) / 2, 0, width, 297);
      body.replaceChildren();
      sheet.querySelector(".invoice-ref-recipient")?.remove();
      sheet.querySelector(".invoice-ref-intro")?.remove();
    }

    for (const row of blocks) {
      body.append(row);
      if (sheet.scrollHeight > A4_HEIGHT_PX && body.rows.length > 1) {
        row.remove();
        await flush();
        body.append(row);
      }
    }
    table.append(totals);
    sheet.append(...tail);
    if (sheet.scrollHeight > A4_HEIGHT_PX && body.rows.length) {
      totals.remove();
      for (const el of tail) el.remove();
      const last = body.rows.length > 1 ? body.lastElementChild : null;
      last?.remove();
      await flush();
      if (last) body.append(last);
      table.append(totals);
      sheet.append(...tail);
    }
    await flush();
    pdf.save(invoiceFilename(type, invoiceNumber, "pdf"));
  } finally {
    host.remove();
  }
}
