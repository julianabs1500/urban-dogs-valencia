import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getContacto } from "@/lib/content";
import { whatsappLink } from "@/lib/site";
import { Result } from "./Result";

export const metadata: Metadata = { title: "Tu reserva", robots: { index: false } };

type Props = { searchParams: Promise<{ session_id?: string; numero?: string }> };

export default async function ReservaPage({ searchParams }: Props) {
  const [{ session_id, numero }, contacto] = await Promise.all([searchParams, getContacto()]);
  if (!session_id && !numero) redirect("/reservar");
  const wsp = whatsappLink(contacto.whatsapp, `Hola, tengo una reserva${numero ? ` (${numero})` : ""} y quería consultar algo.`);
  return (
    <section className="page">
      <div className="wrap narrow">
        <Result sessionId={session_id} numero={numero} whatsapp={wsp} />
      </div>
    </section>
  );
}
