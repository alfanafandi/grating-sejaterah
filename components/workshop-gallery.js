"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Photo } from "./catalog";

const photos = [
  ["grating-workshop", "Panel grating galvanis", "Susunan panel kisi baja galvanis di bengkel"],
  ["hero", "Pemotongan plat", "Mesin potong plat baja di bengkel"],
  ["platform-walkway", "Lantai platform", "Panel grating terpasang sebagai jalur pejalan kaki"],
];

export function WorkshopGallery() {
  const [index, setIndex] = useState(0);
  const [file, caption, alt] = photos[index];
  const move = step => setIndex(i => (i + step + photos.length) % photos.length);
  return <figure className="workshop" aria-label="Foto produk dan proses fabrikasi">
    <Photo source={"/images/" + file + ".webp"} alt={alt} sizes="(max-width: 680px) 100vw, 54vw" priority />
    <figcaption>
      <span aria-live="polite" aria-atomic="true"><b>0{index + 1} / 0{photos.length}</b>{caption}</span>
      <button type="button" aria-label="Foto sebelumnya" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
      <button type="button" aria-label="Foto berikutnya" onClick={() => move(1)}><ArrowRight size={19} /></button>
    </figcaption>
  </figure>;
}
