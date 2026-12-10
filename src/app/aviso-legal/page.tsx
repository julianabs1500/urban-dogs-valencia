import type { Metadata } from "next";
import { LEGAL } from "@/lib/site";

export const metadata: Metadata = { title: "Aviso legal", alternates: { canonical: "/aviso-legal" } };

export default function AvisoLegal() {
  return (
    <section className="page">
      <article className="wrap narrow legal">
        <h1 className="title">Aviso legal</h1>
        <p>En cumplimiento de la Ley 34/2002, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE), te informamos de los datos del titular de esta web:</p>
        <ul>
          <li>Titular: {LEGAL.titular}</li>
          <li>NIF: {LEGAL.nif}</li>
          <li>Domicilio: {LEGAL.domicilio}</li>
          <li>Correo: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></li>
          <li>Actividad: paseo y cuidado de perros en la ciudad de Valencia.</li>
        </ul>
        <h2>Uso de la web</h2>
        <p>Los textos, fotografías, logotipos y diseño de esta web pertenecen a su titular o se usan con permiso. No está permitido copiarlos para otros fines sin autorización.</p>
        <h2>Responsabilidad</h2>
        <p>Intentamos que la información de la web sea correcta y esté al día, pero puede contener errores puntuales. Las condiciones de cada reserva son las que se indican al hacerla.</p>
      </article>
    </section>
  );
}
