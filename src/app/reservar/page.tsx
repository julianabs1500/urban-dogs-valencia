import type { Metadata } from "next";
import { getAgenda, getContacto, getServices } from "@/lib/content";
import { DEMO, DEMO_SERVICES } from "@/lib/demo";
import { Wizard } from "./Wizard";

export const metadata: Metadata = {
  title: "Reservar un paseo",
  description: "Elige el paseo, el día y la hora en la agenda de Urban Dogs Valencia. Paga con tarjeta o en efectivo.",
  alternates: { canonical: "/reservar" },
};

type Props = { searchParams: Promise<{ servicio?: string; cancelada?: string; t?: string }> };

export default async function ReservarPage({ searchParams }: Props) {
  const [{ servicio, cancelada, t }, real, agenda, contacto] = await Promise.all([searchParams, getServices(), getAgenda(), getContacto()]);
  const services = real.length || !DEMO ? real : DEMO_SERVICES;
  return (
    <section className="page">
      <div className="wrap">
        <Wizard services={services} agenda={agenda} whatsapp={contacto.whatsapp} servicio={servicio} cancelada={cancelada && t ? { id: cancelada, token: t } : undefined} />
      </div>
    </section>
  );
}
