"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon, WhatsAppIcon } from "@/components/Icon";
import {
  CARACTERES, SOLO_SOLO, TAMANOS, checkCliente, checkPerro, duracion, duraciones, emptyDraft, euros, fechaLarga, precioDe, proximosDias,
  type Draft, type Errors, type Metodo, type Modalidad, type Pick,
} from "@/lib/booking";
import type { AgendaPublica, Service } from "@/lib/content";
import { DEMO } from "@/lib/demo";
import { hasMaps } from "@/lib/maps";
import { API_URL, whatsappLink } from "@/lib/site";
import { DEFAULT_AGENDA, checkPicks, expandWeekly, overlaps, slotsFor } from "../../../functions/src/agenda";
import { MapPicker, type Point } from "./MapPicker";

const STEPS = ["Servicio", "Tu perro", "Días y horas", "Tus datos", "Pago"];
const LAST = STEPS.length - 1;
const KEY = "ud-reserva";
const SEMANAS = [1, 2, 3, 4, 6, 8, 12];
const DEMO_AGENDA = { ...DEFAULT_AGENDA, antelacionHoras: 2 };
type Slot = { hora: string; libre: boolean };
type Checked = Pick & { libre: boolean };

type Props = { services: Service[]; agenda: AgendaPublica; whatsapp: string; servicio?: string; cancelada?: { id: string; token: string } };

function load(): { draft: Draft; step: number } | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!saved?.draft) return null;
    const d = saved.draft;
    return {
      draft: { ...emptyDraft, ...d, picks: Array.isArray(d.picks) ? d.picks : [], perro: { ...emptyDraft.perro, ...d.perro }, cliente: { ...emptyDraft.cliente, ...d.cliente } },
      step: Number(saved.step) || 0,
    };
  } catch {
    return null;
  }
}

/** Qué modalidades puede elegir este perro con este servicio. */
function modalidades(service: Service | undefined, caracter: string): Modalidad[] {
  if (!service) return ["grupo", "solo"];
  return service.precioGrupoHoraCents > 0 && !SOLO_SOLO.includes(caracter) ? ["grupo", "solo"] : ["solo"];
}

const corto = (p: Pick) => `${fechaLarga(p.fecha)}, ${p.hora}`;

export function Wizard({ services, agenda, whatsapp, servicio, cancelada }: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [day, setDay] = useState("");
  const [slots, setSlots] = useState<Slot[] | "loading" | "error" | null>(null);
  const [checked, setChecked] = useState<Checked[] | "loading" | "error" | null>(null);
  const [map, setMap] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [accepted, setAccepted] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);

  const service = services.find((s) => s.id === draft.servicioId);
  const grupoOk = modalidades(service, draft.perro.caracter).includes("grupo");
  const precio = service ? precioDe(service, draft.modalidad, draft.duracionMin) : 0;
  const days = proximosDias(agenda.diasMax);
  const expanded = useMemo(() => expandWeekly(draft.picks, draft.semanas), [draft.picks, draft.semanas]);
  const finales = Array.isArray(checked) ? checked.filter((c) => c.libre) : [];
  const total = precio * finales.length;
  const varios = finales.length > 1;
  const disponibles = useMemo(
    () => (varios ? (["efectivo", "enlace"] as Metodo[]) : (["tarjeta", "efectivo", "enlace"] as Metodo[])).filter((m) => m !== "efectivo" || agenda.efectivo),
    [varios, agenda.efectivo],
  );

  // Reservar por WhatsApp: el mensaje lleva lo que ya hayas elegido, y lo demás se habla por chat
  const wspText = [
    "Hola, quiero reservar un paseo con Urban Dogs Valencia.",
    service && `• Servicio: ${service.nombre}, ${duracion(draft.duracionMin)}${step > 0 ? (draft.modalidad === "grupo" ? ", en grupo" : ", solo") : ""}`,
    draft.perro.nombre && `• Perro: ${draft.perro.nombre}${draft.perro.raza ? ` (${draft.perro.raza})` : ""}`,
    draft.picks.length > 0 && `• Días: ${draft.picks.map(corto).join("; ")}${draft.semanas > 1 ? `, cada semana durante ${draft.semanas} semanas` : ""}`,
  ].filter(Boolean).join("\n");
  const wsp = whatsappLink(whatsapp, wspText);

  // Recupera lo que ya habías escrito (por ejemplo, al volver de Stripe sin pagar)
  useEffect(() => {
    const saved = load();
    let d = saved?.draft ?? emptyDraft;
    let s = saved?.step ?? 0;
    const pre = services.find((x) => x.id === servicio);
    if (pre && pre.id !== d.servicioId) {
      d = { ...d, servicioId: pre.id, duracionMin: Math.max(pre.duracionMinima, Math.min(60, pre.duracionMaxima)), picks: [] };
      s = 0;
    }
    if (!services.some((x) => x.id === d.servicioId)) {
      d = { ...d, servicioId: "", picks: [] };
      s = 0;
    }
    /* eslint-disable react-hooks/set-state-in-effect -- se lee sessionStorage una vez, al abrir la página */
    if (cancelada) {
      setNotice("No se ha cobrado nada. Puedes revisar los datos y volver a intentarlo.");
      fetch(`${API_URL}/v1/reservas/${encodeURIComponent(cancelada.id)}/abandonar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: cancelada.token }) }).catch(() => {});
      window.history.replaceState(null, "", "/reservar");
    }
    setDraft(d);
    setStep(Math.min(s, LAST));
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [services, servicio, cancelada]);

  useEffect(() => {
    if (ready) sessionStorage.setItem(KEY, JSON.stringify({ draft, step }));
  }, [draft, step, ready]);

  // Si el carácter o el servicio no permiten ir en grupo, pasa a solo
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- corrige una elección que ya no vale
    if (!grupoOk && draft.modalidad === "grupo") setDraft((d) => ({ ...d, modalidad: "solo", picks: [] }));
  }, [grupoOk, draft.modalidad]);

  // El método de pago elegido tiene que valer para el número de paseos
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- corrige una elección que ya no vale
    if (disponibles.length && !disponibles.includes(draft.metodo)) setDraft((d) => ({ ...d, metodo: disponibles[0] }));
  }, [disponibles, draft.metodo]);

  // Horas libres del día que estás mirando
  useEffect(() => {
    if (!day || !service) return;
    if (DEMO) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- modo de prueba: se calcula aquí, sin servidor
      setSlots(slotsFor({ agenda: DEMO_AGENDA, fecha: day, duracionMin: draft.duracionMin, modalidad: draft.modalidad, busy: [], bloqueo: null, now: new Date() }));
      return;
    }
    let alive = true;
    setSlots("loading");
    fetch(`${API_URL}/v1/disponibilidad?servicio=${encodeURIComponent(service.id)}&fecha=${day}&modalidad=${draft.modalidad}&duracion=${draft.duracionMin}`)
      .then(async (r) => {
        if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error);
        return (await r.json()).horas as Slot[];
      })
      .then((h) => alive && setSlots(h))
      .catch(() => alive && setSlots("error"));
    return () => {
      alive = false;
    };
  }, [day, draft.duracionMin, draft.modalidad, service]);

  // Comprueba todos los paseos juntos (también los de las semanas repetidas)
  useEffect(() => {
    if (!service || !expanded.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sin paseos no hay nada que comprobar
      setChecked(expanded.length ? null : []);
      return;
    }
    if (DEMO) {
      const libres = checkPicks({ agenda: DEMO_AGENDA, picks: expanded, duracionMin: draft.duracionMin, modalidad: draft.modalidad, busyByDay: {}, bloqueoByDay: {}, now: new Date() });
      setChecked(expanded.map((p, i) => ({ ...p, libre: libres[i] })));
      return;
    }
    let alive = true;
    setChecked("loading");
    const t = setTimeout(() => {
      fetch(`${API_URL}/v1/disponibilidad`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ servicioId: service.id, modalidad: draft.modalidad, duracionMin: draft.duracionMin, paseos: expanded }),
      })
        .then(async (r) => {
          if (!r.ok) throw new Error();
          return (await r.json()).paseos as Checked[];
        })
        .then((c) => alive && setChecked(c))
        .catch(() => alive && setChecked("error"));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [expanded, draft.duracionMin, draft.modalidad, service]);

  const go = (n: number) => {
    setStep(n);
    setErrors({});
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const next = () => {
    if (step === 0 && !draft.servicioId) return setErrors({ servicio: "Elige un servicio." });
    if (step === 1) {
      const e = checkPerro(draft.perro);
      if (Object.keys(e).length) return setErrors(e);
    }
    if (step === 2) {
      if (!draft.picks.length) return setErrors({ hora: "Elige al menos un día y una hora." });
      if (checked === "loading" || checked === null) return setErrors({ hora: "Un momento, estamos comprobando las horas…" });
      if (checked === "error") return setErrors({ hora: "No se pudieron comprobar las horas. Inténtalo de nuevo." });
      if (!finales.length) return setErrors({ hora: "Ninguno de esos paseos tiene sitio. Elige otras horas." });
    }
    if (step === 3) {
      const e = checkCliente(draft.cliente);
      if (Object.keys(e).length) return setErrors(e);
    }
    go(step + 1);
  };

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const perro = (k: keyof Draft["perro"], v: string) => setDraft((d) => ({ ...d, perro: { ...d.perro, [k]: v } }));
  const cliente = (k: keyof Draft["cliente"], v: string) => setDraft((d) => ({ ...d, cliente: { ...d.cliente, [k]: v } }));

  const togglePick = (p: Pick) =>
    setDraft((d) => ({
      ...d,
      picks: d.picks.some((x) => x.fecha === p.fecha && x.hora === p.hora) ? d.picks.filter((x) => !(x.fecha === p.fecha && x.hora === p.hora)) : [...d.picks, p],
    }));

  const pickPoint = (p: Point) => {
    setDraft((d) => ({ ...d, cliente: { ...d.cliente, ubicacion: p.at, ...(p.address?.calle && { calle: p.address.calle }), ...(p.address?.cp && { cp: p.address.cp }) } }));
    setMap(false);
  };

  const confirmed = (numero: string) => {
    sessionStorage.setItem(
      "ud-confirmada",
      JSON.stringify({ numero, paseos: finales, servicio: `${service?.nombre}, ${duracion(draft.duracionMin)} ${draft.modalidad === "grupo" ? "en grupo" : "solo"}`, perro: draft.perro.nombre, importe: precio, metodo: draft.metodo }),
    );
    sessionStorage.removeItem(KEY);
    router.push(`/reserva?numero=${encodeURIComponent(numero)}`);
  };

  const submit = async () => {
    if (!accepted) return setErrors({ acepta: "Marca la casilla para continuar." });
    setSending(true);
    setErrors({});
    if (DEMO) return confirmed(`PRUEBA-${finales[0].fecha.slice(5).replace("-", "")}${finales[0].hora.replace(":", "")}`);
    try {
      const res = await fetch(`${API_URL}/v1/reservas`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          servicioId: draft.servicioId,
          duracionMin: draft.duracionMin,
          modalidad: draft.modalidad,
          paseos: finales.map(({ fecha, hora }) => ({ fecha, hora })),
          perro: draft.perro,
          cliente: draft.cliente,
          metodo: draft.metodo,
          acepta: true,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors({ enviar: data.error ?? "No se pudo hacer la reserva. Inténtalo de nuevo." });
        return setSending(false);
      }
      if (data.url) return window.location.assign(data.url); // Stripe
      confirmed(data.numero);
    } catch {
      setErrors({ enviar: "No hay conexión. Revisa tu internet e inténtalo de nuevo." });
      setSending(false);
    }
  };

  if (!services.length)
    return (
      <div className="booking-empty card">
        <h1 className="title">Reservas online</h1>
        <p className="muted">Estamos preparando la agenda. Mientras tanto, escríbenos y te buscamos hueco.</p>
        <Link href="/#contacto" className="btn btn-gold">Contactar</Link>
      </div>
    );

  const picked = (f: string) => draft.picks.filter((p) => p.fecha === f);

  return (
    <div className="booking">
      <div className="booking-main">
        <h1 ref={top} className="title">Reserva un paseo</h1>
        {DEMO && <p className="note">Modo de prueba: precios de ejemplo. No se guarda la reserva ni se cobra nada.</p>}
        <ol className="stepper" aria-label="Pasos de la reserva">
          {STEPS.map((s, i) => (
            <li key={s} className={i === step ? "now" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
              {i < step ? <button type="button" onClick={() => go(i)}><span>{i + 1}</span>{s}</button> : <><span>{i + 1}</span>{s}</>}
            </li>
          ))}
        </ol>
        {notice && <p className="note" role="status">{notice}</p>}
        {(wsp || DEMO) && (
          <div className="wsp-box">
            <p><strong>¿Prefieres no rellenar todo?</strong> Escríbenos y te reservamos por WhatsApp.</p>
            {wsp ? (
              <a href={wsp} target="_blank" rel="noreferrer" className="btn btn-wsp btn-sm"><WhatsAppIcon size={18} /> Reservar por WhatsApp</a>
            ) : (
              <span className="muted small">Pon tu número en NEXT_PUBLIC_WHATSAPP (.env.local) o en el panel para activarlo.</span>
            )}
          </div>
        )}

        {!ready ? (
          <p role="status" className="muted">Cargando…</p>
        ) : step === 0 ? (
          <div className="panel">
            <fieldset className="panel">
              <legend>¿Qué paseo necesita tu perro?</legend>
              <div className="options">
                {services.map((s) => (
                  <label key={s.id} className={`option${draft.servicioId === s.id ? " on" : ""}`}>
                    <input
                      type="radio"
                      name="servicio"
                      checked={draft.servicioId === s.id}
                      onChange={() => set({ servicioId: s.id, picks: [], duracionMin: Math.max(s.duracionMinima, Math.min(draft.duracionMin, s.duracionMaxima)) })}
                    />
                    <span className="option-body">
                      <strong>{s.nombre}</strong>
                      <span className="muted">{s.descripcion}</span>
                    </span>
                    <span className="option-price">
                      <small>{s.precioGrupoHoraCents ? "desde" : "solo"}</small>
                      {euros(s.precioGrupoHoraCents || s.precioSoloHoraCents)}
                      <small>la hora</small>
                    </span>
                  </label>
                ))}
              </div>
              {errors.servicio && <p className="error">{errors.servicio}</p>}
            </fieldset>
            {service && (
              <fieldset className="field duration">
                <legend>¿Cuánto tiempo?</legend>
                <div className="chips">
                  {duraciones(service).map((m) => (
                    <label key={m} className={`chip${draft.duracionMin === m ? " on" : ""}`}>
                      <input type="radio" name="duracion" checked={draft.duracionMin === m} onChange={() => set({ duracionMin: m, picks: [] })} />
                      {duracion(m)}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        ) : step === 1 ? (
          <div className="panel form">
            <h2 className="panel-title">Cuéntanos sobre tu perro</h2>
            <div className="row">
              <Field label="Nombre" error={errors.nombre}><input value={draft.perro.nombre} onChange={(e) => perro("nombre", e.target.value)} autoComplete="off" /></Field>
              <Field label="Raza" error={errors.raza}><input value={draft.perro.raza} onChange={(e) => perro("raza", e.target.value)} placeholder="Ej. Mestizo, Golden, Bulldog francés" /></Field>
            </div>
            <div className="row">
              <Field label="Edad" error={errors.edad}><input value={draft.perro.edad} onChange={(e) => perro("edad", e.target.value)} placeholder="Ej. 8 meses, 3 años" /></Field>
              <fieldset className="field">
                <legend>Tamaño</legend>
                <div className="chips">
                  {TAMANOS.map((t) => (
                    <label key={t.id} className={`chip${draft.perro.tamano === t.id ? " on" : ""}`} title={t.hint}>
                      <input type="radio" name="tamano" checked={draft.perro.tamano === t.id} onChange={() => perro("tamano", t.id)} />
                      {t.label}
                    </label>
                  ))}
                </div>
                {errors.tamano && <p className="error">{errors.tamano}</p>}
              </fieldset>
            </div>
            <fieldset className="field">
              <legend>¿Cómo es con otros perros?</legend>
              <div className="chips">
                {CARACTERES.map((c) => (
                  <label key={c.id} className={`chip${draft.perro.caracter === c.id ? " on" : ""}`}>
                    <input type="radio" name="caracter" checked={draft.perro.caracter === c.id} onChange={() => perro("caracter", c.id)} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="field">
              <legend>¿Cómo quieres que pasee? <span className="legend-note">· {duracion(draft.duracionMin)}</span></legend>
              <div className="options two">
                <label className={`option${draft.modalidad === "grupo" ? " on" : ""}${grupoOk ? "" : " off"}`}>
                  <input type="radio" name="modalidad" disabled={!grupoOk} checked={draft.modalidad === "grupo"} onChange={() => set({ modalidad: "grupo", picks: [] })} />
                  <span className="option-body">
                    <strong>En grupo</strong>
                    <span className="muted">
                      {service && !service.precioGrupoHoraCents ? (
                        <>«{service.nombre}» es siempre individual. <button type="button" className="link" onClick={() => go(0)}>Elegir otro paseo</button></>
                      ) : SOLO_SOLO.includes(draft.perro.caracter) ? (
                        "Por su carácter es mejor que pasee solo, más tranquilo y seguro."
                      ) : (
                        "Con otros perros sociables y de carácter compatible."
                      )}
                    </span>
                  </span>
                  {service && service.precioGrupoHoraCents > 0 && <span className="option-price">{euros(precioDe(service, "grupo", draft.duracionMin))}</span>}
                </label>
                <label className={`option${draft.modalidad === "solo" ? " on" : ""}`}>
                  <input type="radio" name="modalidad" checked={draft.modalidad === "solo"} onChange={() => set({ modalidad: "solo", picks: [] })} />
                  <span className="option-body">
                    <strong>Solo</strong>
                    <span className="muted">Paseo individual, con el paseador solo para él.</span>
                  </span>
                  {service && <span className="option-price">{euros(precioDe(service, "solo", draft.duracionMin))}</span>}
                </label>
              </div>
            </fieldset>

            <Field label="Cuidados o cosas que debamos saber" optional>
              <textarea rows={3} value={draft.perro.cuidados} onChange={(e) => perro("cuidados", e.target.value)} placeholder="Medicación, alergias, si tira de la correa, miedos, si puede ir suelto…" />
            </Field>
          </div>
        ) : step === 2 ? (
          <div className="panel">
            <h2 className="panel-title">Elige los días y las horas</h2>
            <p className="muted small">Puedes marcar varios días y varias horas el mismo día. Cada paseo dura {duracion(draft.duracionMin)}.</p>
            <div className="schedule">
              <Calendar days={days} agenda={agenda} value={day} marked={new Set(draft.picks.map((p) => p.fecha))} onChange={setDay} />
              <div className="schedule-hours">
                {!day ? (
                  <p className="muted">Toca un día del calendario para ver sus horas libres.</p>
                ) : (
                  <>
                    <h3 className="hours-title">{fechaLarga(day)}</h3>
                    {slots === "loading" && <p role="status" className="muted">Buscando horas libres…</p>}
                    {slots === "error" && <p role="alert" className="error">No se pudieron cargar las horas. Recarga la página o elige otro día.</p>}
                    {Array.isArray(slots) && !slots.some((s) => s.libre) && <p className="muted">No quedan horas libres este día. Prueba con otro.</p>}
                    {Array.isArray(slots) && slots.some((s) => s.libre) && (
                      <div className="hours">
                        {slots.map((s) => {
                          const on = picked(day).some((p) => p.hora === s.hora);
                          const clash = !on && picked(day).some((p) => overlaps(p, { fecha: day, hora: s.hora }, draft.duracionMin));
                          return (
                            <button key={s.hora} type="button" disabled={!on && (!s.libre || clash)} aria-pressed={on} className={`hour${on ? " on" : ""}`} onClick={() => togglePick({ fecha: day, hora: s.hora })}>
                              {s.hora}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            {draft.picks.length > 0 && (
              <div className="picks">
                <label className="field repeat">
                  <span className="label">Repetir cada semana</span>
                  <select value={draft.semanas} onChange={(e) => set({ semanas: Number(e.target.value) })}>
                    {SEMANAS.map((n) => <option key={n} value={n}>{n === 1 ? "No, solo estos días" : `Durante ${n} semanas`}</option>)}
                  </select>
                </label>
                <h3 className="hours-title">
                  Tus paseos {Array.isArray(checked) && `(${finales.length})`}
                  {checked === "loading" && <span className="muted small"> · comprobando…</span>}
                </h3>
                <ul className="pick-list">
                  {(Array.isArray(checked) ? checked : expanded.map((p) => ({ ...p, libre: true }))).map((p) => (
                    <li key={`${p.fecha} ${p.hora}`} className={p.libre ? "" : "busy"}>
                      <span>{corto(p)}</span>
                      {!p.libre && <small>Sin sitio, no se reservará</small>}
                      {draft.picks.some((x) => x.fecha === p.fecha && x.hora === p.hora) && (
                        <button type="button" className="link" onClick={() => togglePick(p)} aria-label={`Quitar ${corto(p)}`}>Quitar</button>
                      )}
                    </li>
                  ))}
                </ul>
                {checked === "error" && <p className="error">No se pudieron comprobar las horas. Revisa tu conexión.</p>}
              </div>
            )}
            {errors.hora && <p className="error">{errors.hora}</p>}
          </div>
        ) : step === 3 ? (
          <div className="panel form">
            <h2 className="panel-title">Tus datos</h2>
            <Field label="Nombre y apellidos" error={errors.nombre}><input value={draft.cliente.nombre} onChange={(e) => cliente("nombre", e.target.value)} autoComplete="name" /></Field>
            <div className="row">
              <Field label="Correo" error={errors.email}><input type="email" value={draft.cliente.email} onChange={(e) => cliente("email", e.target.value)} autoComplete="email" /></Field>
              <Field label="Teléfono" error={errors.telefono}><input type="tel" value={draft.cliente.telefono} onChange={(e) => cliente("telefono", e.target.value)} autoComplete="tel" placeholder="600 000 000" /></Field>
            </div>
            <h2 className="panel-title">¿Dónde recogemos a {draft.perro.nombre || "tu perro"}?</h2>
            {hasMaps() && (
              <button type="button" className="btn btn-outline" onClick={() => setMap(true)}>
                <Icon name="pin" size={18} /> {draft.cliente.ubicacion ? "Cambiar el punto en el mapa" : "Marcar en el mapa"}
              </button>
            )}
            <div className="row">
              <Field label="Calle y número" error={errors.calle}><input value={draft.cliente.calle} onChange={(e) => cliente("calle", e.target.value)} autoComplete="address-line1" /></Field>
              <Field label="Código postal" error={errors.cp}><input inputMode="numeric" maxLength={5} value={draft.cliente.cp} onChange={(e) => cliente("cp", e.target.value.replace(/\D/g, ""))} autoComplete="postal-code" placeholder="460…" /></Field>
            </div>
            <Field label="Piso, puerta e indicaciones" optional>
              <input value={draft.cliente.detalle} onChange={(e) => cliente("detalle", e.target.value)} placeholder="Ej. 3º B, portal con conserje, llaves en…" />
            </Field>
            {map && <MapPicker start={draft.cliente.ubicacion} onAccept={pickPoint} onClose={() => setMap(false)} />}
          </div>
        ) : (
          <div className="panel">
            <h2 className="panel-title">¿Cómo quieres pagar?</h2>
            {finales.length > 1 && <p className="muted small">Has elegido {finales.length} paseos. Cada uno se paga por separado, {euros(precio)} por paseo.</p>}
            <div className="options">
              {disponibles.includes("tarjeta") && (
                <PayOption on={draft.metodo === "tarjeta"} icon="card" title="Pagar ahora" text="Con tarjeta u otros métodos, en la página segura de Stripe. La reserva queda confirmada al pagar." onChange={() => set({ metodo: "tarjeta" })} />
              )}
              {disponibles.includes("efectivo") && (
                <PayOption on={draft.metodo === "efectivo"} icon="cash" title={finales.length > 1 ? "Efectivo en cada paseo" : "Efectivo el día del paseo"} text="Pagas al paseador al recoger a tu perro. Mejor con el importe justo." onChange={() => set({ metodo: "efectivo" })} />
              )}
              <PayOption
                on={draft.metodo === "enlace"}
                icon="phone"
                title={finales.length > 1 ? "Tarjeta o Bizum en cada paseo" : "Tarjeta o Bizum más tarde"}
                text="Te enviamos por WhatsApp o correo un enlace de pago seguro antes de cada paseo."
                onChange={() => set({ metodo: "enlace" })}
              />
            </div>
            <label className="consent">
              <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span>
                He leído y acepto la <Link href="/privacidad" target="_blank">política de privacidad</Link> y las <Link href="/condiciones" target="_blank">condiciones del servicio</Link>.
              </span>
            </label>
            {errors.acepta && <p className="error">{errors.acepta}</p>}
            {errors.enviar && <p className="error" role="alert">{errors.enviar}</p>}
          </div>
        )}

        {ready && (
          <div className="booking-nav">
            {step > 0 && <button type="button" className="btn btn-ghost" onClick={() => go(step - 1)}><Icon name="back" size={18} stroke={2} /> Atrás</button>}
            {step < LAST ? (
              <button type="button" className="btn btn-gold" onClick={next}>Continuar <Icon name="chevron" size={18} stroke={2} /></button>
            ) : (
              <button type="button" className="btn btn-gold" disabled={sending} onClick={submit}>
                {sending ? "Reservando…" : draft.metodo === "tarjeta" ? `Pagar ${euros(precio)}` : finales.length > 1 ? `Reservar ${finales.length} paseos` : "Confirmar reserva"}
              </button>
            )}
          </div>
        )}
      </div>

      <aside className="summary card" aria-label="Resumen de la reserva">
        <h2>Tu reserva</h2>
        <dl>
          <div><dt>Servicio</dt><dd>{service ? `${service.nombre} · ${duracion(draft.duracionMin)}` : "—"}</dd></div>
          <div><dt>Perro</dt><dd>{draft.perro.nombre || "—"}</dd></div>
          <div><dt>Paseo</dt><dd>{step > 0 ? (draft.modalidad === "grupo" ? "En grupo" : "Solo") : "—"}</dd></div>
          <div><dt>Paseos</dt><dd>{finales.length ? (finales.length === 1 ? corto(finales[0]) : `${finales.length} paseos`) : "—"}</dd></div>
        </dl>
        {finales.length > 1 ? (
          <>
            <p className="summary-total"><span>Por paseo</span><strong>{euros(precio)}</strong></p>
            <p className="muted small">{finales.length} paseos · {euros(total)} en total, pagando cada uno por separado.</p>
          </>
        ) : (
          <p className="summary-total"><span>Total</span><strong>{service && step > 0 ? euros(precio) : "—"}</strong></p>
        )}
        <p className="muted small">Si necesitas cambiar o cancelar, escríbenos con al menos 24 horas de antelación.</p>
      </aside>
    </div>
  );
}

function PayOption({ on, icon, title, text, onChange }: { on: boolean; icon: "card" | "cash" | "phone"; title: string; text: string; onChange: () => void }) {
  return (
    <label className={`option${on ? " on" : ""}`}>
      <input type="radio" name="metodo" checked={on} onChange={onChange} />
      <span className="option-icon"><Icon name={icon} /></span>
      <span className="option-body">
        <strong>{title}</strong>
        <span className="muted">{text}</span>
      </span>
    </label>
  );
}

const WEEK = ["L", "M", "X", "J", "V", "S", "D"];
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Calendario mensual. Los días con paseos elegidos llevan un punto. */
function Calendar({ days, agenda, value, marked, onChange }: { days: ReturnType<typeof proximosDias>; agenda: AgendaPublica; value: string; marked: Set<string>; onChange: (f: string) => void }) {
  const months = [...new Set(days.map((d) => d.fecha.slice(0, 7)))];
  const [m, setM] = useState(() => Math.max(0, months.indexOf((value || days[0].fecha).slice(0, 7))));
  const month = months[m];
  const bookable = new Set(days.filter((d) => agenda.dias[d.dia]?.abierto).map((d) => d.fecha));
  const first = new Date(`${month}-01T12:00:00Z`);
  const lead = (first.getUTCDay() + 6) % 7; // huecos antes del día 1 (la semana empieza en lunes)
  const total = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const hoy = days[0].fecha;

  return (
    <div className="calendar">
      <div className="cal-head">
        <button type="button" disabled={m === 0} onClick={() => setM(m - 1)} aria-label="Mes anterior"><Icon name="back" size={18} stroke={2} /></button>
        <strong>{MESES[first.getUTCMonth()]} {first.getUTCFullYear()}</strong>
        <button type="button" disabled={m === months.length - 1} onClick={() => setM(m + 1)} aria-label="Mes siguiente"><Icon name="chevron" size={18} stroke={2} /></button>
      </div>
      <div className="cal-grid">
        {WEEK.map((w) => <span key={w} className="cal-week" aria-hidden="true">{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const fecha = `${month}-${String(i + 1).padStart(2, "0")}`;
          return (
            <button
              key={fecha}
              type="button"
              disabled={!bookable.has(fecha)}
              aria-pressed={value === fecha}
              aria-label={`${fechaLarga(fecha)}${marked.has(fecha) ? ", con paseo elegido" : ""}`}
              className={`cal-day${value === fecha ? " on" : ""}${fecha === hoy ? " today" : ""}${marked.has(fecha) ? " marked" : ""}`}
              onClick={() => onChange(fecha)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="muted small">Los días en gris están cerrados o fuera de plazo. Un punto: ya tiene paseo elegido.</p>
    </div>
  );
}

function Field({ label, error, optional, children }: { label: string; error?: string; optional?: boolean; children: React.ReactElement }) {
  return (
    <label className="field">
      <span className="label">{label}{optional && <small> (opcional)</small>}</span>
      {children}
      {error && <span className="error">{error}</span>}
    </label>
  );
}
