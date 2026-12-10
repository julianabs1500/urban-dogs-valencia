import type { Metadata } from "next";

export const metadata: Metadata = { title: "Condiciones del servicio", alternates: { canonical: "/condiciones" } };

// Revisa estas condiciones antes de publicar la web: son una base, ajústalas a cómo trabajas.
export default function Condiciones() {
  return (
    <section className="page">
      <article className="wrap narrow legal">
        <h1 className="title">Condiciones del servicio</h1>
        <h2>La reserva</h2>
        <p>La reserva queda confirmada al pagar con tarjeta o, si eliges efectivo, al terminar el proceso en la web. Te enseñamos un número de reserva que conviene guardar.</p>
        <h2>Pago</h2>
        <p>Con tarjeta se paga al reservar. En efectivo se paga al paseador al recoger al perro, mejor con el importe justo.</p>
        <h2>Cambios y cancelaciones</h2>
        <p>Puedes cambiar o cancelar escribiéndonos con al menos 24 horas de antelación. Si pagaste con tarjeta, te devolvemos el importe completo. Con menos antelación, consúltanos.</p>
        <h2>Tu perro</h2>
        <p>Cuéntanos al reservar cualquier cosa importante: carácter, miedos, salud, medicación o si es reactivo con otros perros. Debe llevar collar o arnés y la identificación que exige la normativa. Si el día del paseo vemos que no es seguro salir (por su salud o por el tiempo), te avisaremos y buscaremos otra hora.</p>
        <h2>Recogida</h2>
        <p>Recogemos y devolvemos a tu perro en la dirección indicada, dentro de la ciudad de Valencia. Si no hay nadie para entregarlo y no hemos acordado otra forma, te llamaremos.</p>
      </article>
    </section>
  );
}
