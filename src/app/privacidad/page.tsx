import type { Metadata } from "next";
import { LEGAL } from "@/lib/site";

export const metadata: Metadata = { title: "Política de privacidad", alternates: { canonical: "/privacidad" } };

export default function Privacidad() {
  return (
    <section className="page">
      <article className="wrap narrow legal">
        <h1 className="title">Política de privacidad</h1>
        <h2>Responsable</h2>
        <p>{LEGAL.titular}, NIF {LEGAL.nif}, con domicilio en {LEGAL.domicilio}. Correo: <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</p>
        <h2>Qué datos tratamos y para qué</h2>
        <p>Al reservar nos das tu nombre, correo, teléfono y la dirección de recogida, y los datos de tu perro (nombre, raza, tamaño, edad, carácter y cuidados). Los usamos solo para gestionar la reserva, recoger a tu perro, cobrar el servicio y hablar contigo sobre él.</p>
        <p>Si pagas con tarjeta, el pago lo procesa Stripe en su propia página: nosotros no vemos ni guardamos los datos de tu tarjeta.</p>
        <h2>Base legal</h2>
        <p>La ejecución del servicio que contratas (art. 6.1.b RGPD) y el cumplimiento de obligaciones fiscales (art. 6.1.c RGPD).</p>
        <h2>Cuánto tiempo los guardamos</h2>
        <p>Mientras sea necesario para prestar el servicio y, después, el tiempo que exija la ley (por ejemplo, la normativa fiscal).</p>
        <h2>Con quién los compartimos</h2>
        <p>Con los proveedores que necesitamos para funcionar: Google Firebase (alojamiento de la web y de las reservas), Stripe (pagos con tarjeta) y Google Maps (si marcas tu dirección en el mapa). No vendemos tus datos ni los usamos para publicidad.</p>
        <h2>Tus derechos</h2>
        <p>Puedes pedir acceso, rectificación, supresión, oposición, limitación y portabilidad escribiendo a <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>. Si crees que no hemos atendido bien tu petición, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
      </article>
    </section>
  );
}
