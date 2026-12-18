"use client";

import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;
const A4_PIXEL_RATIO = 2480 / A4_WIDTH_PX; // ~3.1234 => 2480 x 3508 px (300 DPI A4)

export function invoiceFilename(type, invoiceNumber, ext) {
  const prefix = type === "pelunasan" ? "Invoice_Pelunasan" : "Invoice_DP";
  const code = String(invoiceNumber || "001")
    .replace(/^GS\/INV\//, "GS-")
    .replace(/[^a-zA-Z0-9_-]+/g, "-");
  return `${prefix}_${code}.${ext}`;
}

async function waitForAssets(node) {
  if (typeof document !== "undefined" && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const images = Array.from(node.querySelectorAll("img"));
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        return typeof img.decode === "function" ? img.decode().catch(() => {}) : Promise.resolve();
      }
      return new Promise((resolve) => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    }),
  );
}

async function renderSheetToPng(node) {
  await waitForAssets(node);
  const width = A4_WIDTH_PX;
  const height = Math.max(A4_HEIGHT_PX, Math.ceil(node.scrollHeight));
  const dataUrl = await toPng(node, {
    backgroundColor: "#ffffff",
    width,
    height,
    pixelRatio: A4_PIXEL_RATIO,
    style: {
      width: `${width}px`,
      minHeight: `${A4_HEIGHT_PX}px`,
      margin: "0",
      boxShadow: "none",
    },
  });
  return { dataUrl, width, height };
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
  const { dataUrl } = await renderSheetToPng(node);
  triggerDownload(dataUrl, invoiceFilename(type, invoiceNumber, "png"));
}

export async function downloadInvoicePdf(node, type, invoiceNumber) {
  if (!node) throw new Error("Elemen invoice tidak ditemukan.");
  const { dataUrl, width, height } = await renderSheetToPng(node);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidthMm = 210;
  const pageHeightMm = 297;
  const renderedHeightMm = (height / width) * pageWidthMm;

  if (renderedHeightMm <= pageHeightMm + 1) {
    pdf.addImage(dataUrl, "PNG", 0, 0, pageWidthMm, Math.min(pageHeightMm, renderedHeightMm));
  } else {
    let remainingHeight = renderedHeightMm;
    let positionY = 0;
    pdf.addImage(dataUrl, "PNG", 0, positionY, pageWidthMm, renderedHeightMm);
    remainingHeight -= pageHeightMm;
    while (remainingHeight > 0.5) {
      positionY -= pageHeightMm;
      pdf.addPage();
      pdf.addImage(dataUrl, "PNG", 0, positionY, pageWidthMm, renderedHeightMm);
      remainingHeight -= pageHeightMm;
    }
  }
  pdf.save(invoiceFilename(type, invoiceNumber, "pdf"));
}
