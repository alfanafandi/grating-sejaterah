"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin, Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MiniCart } from "./mini-cart";

const links = [["Beranda", "/"], ["Katalog", "/katalog"], ["Portofolio", "/portofolio"], ["Profil bengkel", "/profil"]];

export function Brand({ name = "GRATING SEJAHTERA" }) {
  return <Link className="brand" href="/">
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
  return <header className="site-header" onKeyDown={(event) => {
    if (event.key === "Escape" && open) {
      close();
      menuButton.current?.focus();
    }
  }}>
    <div className="site-utility">
      <div className="frame utility-row">
        <span><MapPin size={15} aria-hidden="true" /> Buduran, Sidoarjo · Buka {hours}</span>
        <Link href="/kontak" onClick={close}>Kontak bengkel</Link>
      </div>
    </div>
    <div className="frame header-row">
      <Brand name={name} />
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
