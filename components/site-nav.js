"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock3, MapPin, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MiniCart } from "./mini-cart";

const links = [["Beranda", "/"], ["Katalog", "/katalog"], ["Portofolio", "/portofolio"], ["Profil bengkel", "/profil"], ["Kontak", "/kontak"]];

export function Brand({ name = "GRATING SEJAHTERA", onNavigate }) {
  return <Link className="brand" href="/" onClick={onNavigate}>
    <img className="brand-logo" src="/images/grating-sejahterah-logo.webp" width={48} height={48} alt="" />
    <span>{name}</span>
  </Link>;
}

export function SiteNav({ name, hours, products = [] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef(null);
  const mainMenu = useRef(null);
  const close = () => setOpen(false);
  useEffect(() => {
    if (open) mainMenu.current?.querySelector("a")?.focus();
  }, [open]);
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 781px)");
    const reset = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", reset);
    return () => wide.removeEventListener("change", reset);
  }, []);
  return <header className="site-header" onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      close();
      menuButton.current?.focus();
    }
  }}>
    <div className="site-utility">
      <div className="frame utility-row">
        <Link href="/kontak" onClick={close}><MapPin size={14} aria-hidden="true" /> Buduran, Sidoarjo</Link>
        <span><Clock3 size={14} aria-hidden="true" /> Buka {hours}</span>
      </div>
    </div>
    <div className="frame header-row">
      <Brand name={name} onNavigate={close} />
      <nav ref={mainMenu} id="site-main-menu" className={open ? "site-nav expanded" : "site-nav"} aria-label="Navigasi utama">
        {links.map(([label, href]) => {
          const current = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
          return <Link key={href} href={href} onClick={close} aria-current={current ? "page" : undefined}>{label}</Link>;
        })}
      </nav>
      <div className="header-actions">
        <MiniCart products={products} onNavigate={close} />
        <button ref={menuButton} type="button" className="menu-button" aria-controls="site-main-menu" aria-expanded={open} aria-label={open ? "Tutup menu" : "Buka menu"} onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
    </div>
  </header>;
}
