import Link from "next/link";
import { SLOGAN } from "@/lib/site";

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap footer-grid">
        <div className="footer-brand">
          <p className="footer-name"><span className="gold-text">URBAN</span> DOGS VALENCIA</p>
          <p className="eyebrow">Dog Walking &amp; Care</p>
          <p className="slogan">«{SLOGAN}»</p>
          <p className="muted">Servicio profesional de paseo y cuidado personalizado de perros en Valencia. Atención responsable, cercana y adaptada a cada perro.</p>
        </div>
        <div>
          <h2 className="footer-title">Navegación</h2>
          <ul className="footer-list">
            <li><Link href="/#servicios">Servicios</Link></li>
            <li><Link href="/#sobre-nosotros">Sobre nosotros</Link></li>
            <li><Link href="/#como-funciona">Cómo funciona</Link></li>
            <li><Link href="/#galeria">Galería</Link></li>
            <li><Link href="/reservar">Reservar un paseo</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="footer-title">Información legal</h2>
          <ul className="footer-list">
            <li><Link href="/aviso-legal">Aviso legal</Link></li>
            <li><Link href="/privacidad">Política de privacidad</Link></li>
            <li><Link href="/condiciones">Condiciones del servicio</Link></li>
            <li><Link href="/cookies">Política de cookies</Link></li>
          </ul>
        </div>
      </div>
      <p className="wrap footer-copy">© {new Date().getFullYear()} Urban Dogs Valencia. Todos los derechos reservados.</p>
    </footer>
  );
}
