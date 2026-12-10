import type { Metadata } from "next";

export const metadata: Metadata = { title: "Política de cookies", alternates: { canonical: "/cookies" } };

export default function Cookies() {
  return (
    <section className="page">
      <article className="wrap narrow legal">
        <h1 className="title">Política de cookies</h1>
        <p>Esta web no usa cookies de publicidad ni de analítica.</p>
        <p>Mientras haces una reserva, guardamos lo que vas escribiendo en el almacenamiento de tu navegador (solo durante esa visita), para que no lo pierdas si vuelves atrás. Es imprescindible para el servicio y se borra al cerrar la pestaña.</p>
        <p>Si eliges marcar tu dirección en el mapa, se carga Google Maps, que puede usar sus propias cookies. Si pagas con tarjeta, el pago se hace en la página de Stripe, con sus propias cookies. Puedes consultar sus políticas en sus webs.</p>
      </article>
    </section>
  );
}
