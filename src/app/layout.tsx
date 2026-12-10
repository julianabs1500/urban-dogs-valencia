import type { Metadata, Viewport } from "next";
import { Cinzel, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { WhatsAppIcon } from "@/components/Icon";
import { getContacto } from "@/lib/content";
import { SITE_URL, whatsappLink } from "@/lib/site";

const display = Cinzel({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
const body = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Urban Dogs Valencia | Paseadores de perros profesionales", template: "%s | Urban Dogs Valencia" },
  description: "Paseadores de perros en Valencia y cuidado personalizado. Reserva online paseos individuales y adaptados a tu perro. Su bienestar, nuestra responsabilidad.",
  keywords: ["paseadores de perros Valencia", "paseo de perros Valencia", "dog walking Valencia", "cuidado de perros Valencia"],
  openGraph: {
    siteName: "Urban Dogs Valencia",
    locale: "es_ES",
    type: "website",
    title: "Urban Dogs Valencia | Mucho más que un paseo",
    description: "Paseos personalizados para perros en Valencia, con atención, responsabilidad y cariño.",
  },
};

export const viewport: Viewport = { themeColor: "#07172E" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const wsp = whatsappLink((await getContacto()).whatsapp);
  return (
    <html lang="es" className={`${display.variable} ${body.variable}`}>
      <body>
        <a href="#contenido" className="skip">Ir al contenido</a>
        <Header />
        <main id="contenido">{children}</main>
        <Footer />
        {wsp && (
          <a href={wsp} target="_blank" rel="noreferrer" className="wsp-float" aria-label="Escríbenos por WhatsApp">
            <WhatsAppIcon size={30} />
          </a>
        )}
      </body>
    </html>
  );
}
