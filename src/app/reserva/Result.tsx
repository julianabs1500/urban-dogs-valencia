"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { euros, fechaLarga } from "@/lib/booking";
import { API_URL } from "@/lib/site";

type Info = { numero: string; fecha?: string; hora?: string; servicio?: string; perro?: string; importe?: number; metodo?: string; paseos?: { fecha: string; hora: string }[] };
type State = { kind: "wait" } | { kind: "paid"; info: Info } | { kind: "cash"; info: Info } | { kind: "processing"; info: Info } | { kind: "unknown" };

/** Con tarjeta pregunta a Stripe (a través de la función) si se pagó: la URL por sí sola no demuestra nada. */
export function Result({ sessionId, numero, whatsapp }: { sessionId?: string; numero?: string; whatsapp: string | null }) {
  const [state, setState] = useState<State>({ kind: "wait" });

  useEffect(() => {
    let alive = true;
    (async () => {
      if (numero) {
        let info: Info = { numero };
        try {
          const saved = JSON.parse(sessionStorage.getItem("ud-confirmada") ?? "null");
          if (saved?.numero === numero) info = saved;
        } catch {
          /* sin datos guardados: se enseña solo el número */
        }
        if (alive) setState({ kind: "cash", info });
        return;
      }
      try {
        const res = await fetch(`${API_URL}/v1/pago/${encodeURIComponent(sessionId ?? "")}`);
        const d = await res.json();
        if (!alive) return;
        if (res.ok && d.pagada) {
          sessionStorage.removeItem("ud-reserva");
          setState({ kind: "paid", info: d });
        } else if (res.ok && d.procesando) setState({ kind: "processing", info: d });
        else setState({ kind: "unknown" });
      } catch {
        if (alive) setState({ kind: "unknown" });
      }
    })();
    return () => {
      alive = false;
    };
  }, [sessionId, numero]);

  if (state.kind === "wait") return <h1 className="title" role="status">Comprobando tu reserva…</h1>;

  if (state.kind === "unknown")
    return (
      <div className="result card">
        <h1 className="title">No hemos podido confirmar el pago</h1>
        <p className="muted">Si te han cobrado, no pagues otra vez: escríbenos y lo revisamos al momento.</p>
        <div className="result-actions">
          {whatsapp && <a href={whatsapp} className="btn btn-gold" target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
          <Link href="/reservar" className="btn btn-outline">Volver a la reserva</Link>
        </div>
      </div>
    );

  const { info } = state;
  return (
    <div className="result card">
      {info.numero.startsWith("PRUEBA") && <p className="note">Modo de prueba: esta reserva no se ha guardado.</p>}
      <span className="result-check"><Icon name="check" size={36} stroke={2} /></span>
      <h1 className="title">
        {state.kind === "processing" ? "Estamos confirmando tu pago" : "¡Reserva confirmada!"}
      </h1>
      <p className="muted">
        {state.kind === "paid" && "Pago recibido. Te esperamos el día del paseo."}
        {state.kind === "cash" && info.metodo === "tarjeta" && "Modo de prueba: con la web conectada, aquí se pagaría con tarjeta en Stripe."}
        {state.kind === "cash" && info.metodo === "efectivo" && `Pagarás en efectivo al paseador al recoger a ${info.perro ?? "tu perro"}${info.importe ? `: ${euros(info.importe)} por paseo` : ""}.`}
        {state.kind === "cash" && info.metodo === "enlace" && `Te enviaremos un enlace de pago antes de cada paseo${info.importe ? ` (${euros(info.importe)} por paseo)` : ""}.`}
        {state.kind === "processing" && "Algunos métodos de pago tardan unos minutos. Guardamos tu hora mientras tanto."}
      </p>
      <dl className="result-data">
        <div><dt>Número de reserva</dt><dd>{info.numero}</dd></div>
        {info.servicio && <div><dt>Servicio</dt><dd>{info.servicio}</dd></div>}
        {info.fecha && <div><dt>Día y hora</dt><dd>{fechaLarga(info.fecha)}{info.hora && `, ${info.hora}`}</dd></div>}
        {info.paseos?.length === 1 && <div><dt>Día y hora</dt><dd>{fechaLarga(info.paseos[0].fecha)}, {info.paseos[0].hora}</dd></div>}
        {info.paseos && info.paseos.length > 1 && (
          <div className="result-list">
            <dt>{info.paseos.length} paseos</dt>
            <dd><ul>{info.paseos.map((p) => <li key={`${p.fecha}${p.hora}`}>{fechaLarga(p.fecha)}, {p.hora}</li>)}</ul></dd>
          </div>
        )}
        {info.perro && <div><dt>Perro</dt><dd>{info.perro}</dd></div>}
      </dl>
      <p className="muted small">Guarda el número de reserva. Para cambiar o cancelar, escríbenos con al menos 24 horas de antelación.</p>
      <div className="result-actions">
        {whatsapp && <a href={whatsapp} className="btn btn-outline" target="_blank" rel="noreferrer">Escribir por WhatsApp</a>}
        <Link href="/" className="btn btn-gold">Volver al inicio</Link>
      </div>
    </div>
  );
}
