"use client";

import { useState } from "react";
import Link from "next/link";
import { Emblem, Icon } from "./Icon";

const LINKS = [
  ["/#inicio", "Inicio"],
  ["/#servicios", "Servicios"],
  ["/#sobre-nosotros", "Sobre nosotros"],
  ["/#como-funciona", "Cómo funciona"],
  ["/#galeria", "Galería"],
  ["/#contacto", "Contacto"],
] as const;

export function Logo() {
  return (
    <Link href="/" className="logo" aria-label="Urban Dogs Valencia, inicio">
      <span className="logo-badge"><Emblem size={40} /></span>
      <span className="logo-text">
        <span className="logo-name"><span className="gold-text">URBAN</span> DOGS</span>
        <span className="logo-city">VALENCIA</span>
        <span className="logo-tag">Dog Walking &amp; Care</span>
      </span>
    </Link>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  return (
    <header className="nav">
      <div className="wrap nav-bar">
        <Logo />
        <nav className="nav-links" aria-label="Navegación principal">
          {LINKS.map(([href, label]) => <Link key={href} href={href}>{label}</Link>)}
        </nav>
        <div className="nav-actions">
          <Link href="/reservar" className="btn btn-gold btn-sm">Reservar paseo</Link>
          <button type="button" className="nav-toggle" aria-label={open ? "Cerrar el menú" : "Abrir el menú"} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? "close" : "menu"} stroke={1.8} />
          </button>
        </div>
      </div>
      {open && (
        <nav className="nav-mobile" aria-label="Menú">
          {LINKS.map(([href, label]) => <Link key={href} href={href} onClick={() => setOpen(false)}>{label}</Link>)}
          <Link href="/reservar" className="gold" onClick={() => setOpen(false)}>Reservar un paseo</Link>
        </nav>
      )}
    </header>
  );
}
