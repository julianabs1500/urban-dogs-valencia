import * as admin from "firebase-admin";
import { randomUUID } from "node:crypto";
import { setGlobalOptions } from "firebase-functions/v2";
import { onRequest } from "firebase-functions/v2/https";
import cors from "cors";
import express from "express";
import Stripe from "stripe";
import { checkPicks, madridDate, parseAgenda, slotsFor, unidadesDe, type Agenda, type Bloqueo, type Busy, type Modalidad, type Pick } from "./agenda";
import { BookingError, parseBooking, parseDuracion, parsePaseos, precioDe, toServicio, type Servicio } from "./validate";

admin.initializeApp();
const db = admin.firestore();
setGlobalOptions({ region: "europe-west1", maxInstances: 10 });

const PROJECT = process.env.GCLOUD_PROJECT ?? "";
const SITE = process.env.SITE_URL || "https://urbandogsvalencia.es";
const HOLD_MIN = 31; // tiempo que se guarda el hueco mientras se paga con tarjeta (Stripe pide 30 como mínimo)
const now = () => new Date();
const ts = admin.firestore.FieldValue.serverTimestamp;

// Webs a las que Stripe puede devolver al cliente. Cualquier otra vuelve a SITE.
const isOurs = (o: unknown): o is string =>
  typeof o === "string" &&
  (o === SITE ||
    /^https:\/\/(www\.)?urbandogsvalencia\.(es|com)$/.test(o) ||
    /^http:\/\/localhost:\d+$/.test(o) ||
    (PROJECT !== "" && new RegExp(`^https://[a-z0-9-]+--${PROJECT}\\.[a-z0-9-]+\\.hosted\\.app$`).test(o)));

const stripe = () => new Stripe(process.env.STRIPE_KEY!);

// ---------- Lecturas comunes ----------

const ACTIVE = ["confirmada", "completada"];

/** Paseos que ocupan sitio un día: confirmados y los que se están pagando ahora mismo. */
function busyFrom(docs: admin.firestore.QueryDocumentSnapshot[], at: Date, agenda: Agenda): Busy[] {
  return docs
    .map((d) => d.data())
    .filter((r) => ACTIVE.includes(r.estado) || (r.estado === "pendiente_pago" && r.expira?.toDate() > at))
    .map((r) => ({ hora: r.hora, duracionMin: r.duracionMin ?? r.servicio?.duracionMin ?? 60, unidades: unidadesDe(r.modalidad === "grupo" ? "grupo" : "solo", agenda) }));
}

const toBloqueo = (d: admin.firestore.DocumentData | undefined): Bloqueo =>
  d ? { todoElDia: d.todoElDia === true, horas: Array.isArray(d.horas) ? d.horas.filter((h: unknown) => typeof h === "string") : [] } : null;

async function getServicio(id: string): Promise<Servicio> {
  const s = toServicio(id, (await db.doc(`services/${id.replace(/[^A-Za-z0-9_-]/g, "") || "x"}`).get()).data());
  if (!s) throw new BookingError("Ese servicio ya no está disponible. Elige otro, por favor.");
  return s;
}

function checkOptions(servicio: Servicio, modalidad: Modalidad, duracionMin: number) {
  if (duracionMin < servicio.duracionMinima || duracionMin > servicio.duracionMaxima) throw new BookingError("Esa duración no está disponible para este servicio");
  if (!precioDe(servicio, modalidad, duracionMin)) throw new BookingError("Este servicio no se hace en grupo. Elige paseo solo.");
}

/** Lo ocupado y bloqueado de cada día de la lista. Con tx, dentro de una transacción. */
async function readDays(fechas: string[], agenda: Agenda, at: Date, tx?: admin.firestore.Transaction) {
  const busyByDay: Record<string, Busy[]> = {};
  const bloqueoByDay: Record<string, Bloqueo> = {};
  await Promise.all(
    fechas.map(async (f) => {
      const q = db.collection("reservas").where("fecha", "==", f);
      const b = db.doc(`bloqueos/${f}`);
      const [res, blo] = tx ? await Promise.all([tx.get(q), tx.get(b)]) : await Promise.all([q.get(), b.get()]);
      busyByDay[f] = busyFrom(res.docs, at, agenda);
      bloqueoByDay[f] = toBloqueo(blo.data());
    }),
  );
  return { busyByDay, bloqueoByDay };
}

function fail(res: express.Response, error: unknown, message: string) {
  if (error instanceof BookingError) return res.status(400).json({ error: error.message });
  console.error(message, error);
  return res.status(500).json({ error: message });
}

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "100kb" }));

// ---------- Horas libres ----------

/** Horas de inicio de un día para una duración y modalidad. */
app.get("/v1/disponibilidad", async (req, res) => {
  try {
    const fecha = String(req.query.fecha ?? "");
    const modalidad: Modalidad = req.query.modalidad === "grupo" ? "grupo" : "solo";
    const duracionMin = parseDuracion(Number(req.query.duracion));
    const servicio = await getServicio(String(req.query.servicio ?? ""));
    checkOptions(servicio, modalidad, duracionMin);
    const agenda = parseAgenda((await db.doc("settings/agenda").get()).data());
    const at = now();
    const { busyByDay, bloqueoByDay } = await readDays([fecha.replace(/[^0-9-]/g, "") || "x"], agenda, at);
    res.set("Cache-Control", "no-store");
    return res.json({ horas: slotsFor({ agenda, fecha, duracionMin, modalidad, busy: busyByDay[fecha] ?? [], bloqueo: bloqueoByDay[fecha] ?? null, now: at }) });
  } catch (error) {
    return fail(res, error, "No se pudieron cargar las horas. Inténtalo de nuevo.");
  }
});

/** Comprueba una lista de paseos (por ejemplo, los de varias semanas) antes de reservarlos. */
app.post("/v1/disponibilidad", async (req, res) => {
  try {
    const modalidad: Modalidad = req.body?.modalidad === "grupo" ? "grupo" : "solo";
    const duracionMin = parseDuracion(req.body?.duracionMin);
    const paseos = parsePaseos(req.body?.paseos);
    const servicio = await getServicio(String(req.body?.servicioId ?? ""));
    checkOptions(servicio, modalidad, duracionMin);
    const agenda = parseAgenda((await db.doc("settings/agenda").get()).data());
    const at = now();
    const days = await readDays([...new Set(paseos.map((p) => p.fecha))], agenda, at);
    const libres = checkPicks({ agenda, picks: paseos, duracionMin, modalidad, now: at, ...days });
    return res.json({ paseos: paseos.map((p, i) => ({ ...p, libre: libres[i] })) });
  } catch (error) {
    return fail(res, error, "No se pudo comprobar la disponibilidad. Inténtalo de nuevo.");
  }
});

// ---------- Crear reserva ----------

app.post("/v1/reservas", async (req, res) => {
  try {
    const b = parseBooking(req.body);
    const servicio = await getServicio(b.servicioId);
    checkOptions(servicio, b.modalidad, b.duracionMin);
    const agenda = parseAgenda((await db.doc("settings/agenda").get()).data());
    if (b.metodo === "efectivo" && !agenda.efectivo) throw new BookingError("Ahora mismo no aceptamos pago en efectivo");
    const importe = precioDe(servicio, b.modalidad, b.duracionMin);
    const at = now();
    const token = randomUUID();
    const expira = new Date(at.getTime() + HOLD_MIN * 60_000);
    const fechas = [...new Set(b.paseos.map((p) => p.fecha))];
    const refs = b.paseos.map(() => db.collection("reservas").doc());

    // Todo en una transacción con el documento de cada día: dos personas no pueden coger el último hueco a la vez
    const numero = await db.runTransaction(async (tx) => {
      const counterRef = db.doc("settings/contador");
      const dayRefs = fechas.map((f) => db.doc(`dias/${f}`));
      const [counter, ...daySnaps] = await Promise.all([tx.get(counterRef), ...dayRefs.map((r) => tx.get(r))]);
      const days = await readDays(fechas, agenda, at, tx);
      const libres = checkPicks({ agenda, picks: b.paseos, duracionMin: b.duracionMin, modalidad: b.modalidad, now: at, ...days });
      const ocupados = b.paseos.filter((_, i) => !libres[i]);
      if (ocupados.length)
        throw new BookingError(`Ya no queda sitio el ${ocupados.map((p) => `${p.fecha.split("-").reverse().slice(0, 2).join("/")} a las ${p.hora}`).join(", ")}. Quítalo o elige otra hora.`);

      const n = (counter.data()?.ultimo ?? 1000) + 1;
      const base = `UD-${n}`;
      tx.set(counterRef, { ultimo: n }, { merge: true });
      dayRefs.forEach((r, i) => tx.set(r, { reservas: (daySnaps[i].data()?.reservas ?? 0) + 1 }, { merge: true }));
      b.paseos.forEach((p: Pick, i) => {
        const inicio = madridDate(p.fecha, p.hora);
        tx.create(refs[i], {
          numero: b.paseos.length > 1 ? `${base}-${i + 1}` : base,
          grupo: { numero: base, paseo: i + 1, de: b.paseos.length },
          estado: b.metodo === "tarjeta" ? "pendiente_pago" : "confirmada",
          fecha: p.fecha,
          hora: p.hora,
          duracionMin: b.duracionMin,
          inicio: admin.firestore.Timestamp.fromDate(inicio),
          fin: admin.firestore.Timestamp.fromDate(new Date(inicio.getTime() + b.duracionMin * 60_000)),
          servicio,
          modalidad: b.modalidad,
          perro: b.perro,
          cliente: b.cliente,
          pago: { metodo: b.metodo, estado: "pendiente", importeCents: importe, token },
          ...(b.metodo === "tarjeta" && { expira: admin.firestore.Timestamp.fromDate(expira) }),
          notas: "",
          aceptaCondiciones: true,
          creada: ts(),
          actualizada: ts(),
        });
      });
      return base;
    });

    if (b.metodo !== "tarjeta") return res.json({ numero, paseos: b.paseos.length, importe });

    // Un solo paseo, pagado ahora con tarjeta
    const ref = refs[0];
    const p = b.paseos[0];
    const origin = isOurs(req.headers.origin) ? req.headers.origin : SITE;
    try {
      const session = await checkout({
        reservaId: ref.id,
        numero,
        importe,
        nombre: `${servicio.nombre} ${b.modalidad === "grupo" ? "en grupo" : "solo"} · ${b.perro.nombre}`,
        descripcion: `${p.fecha.split("-").reverse().join("/")} a las ${p.hora}`,
        email: b.cliente.email,
        expira,
        success: `${origin}/reserva?session_id={CHECKOUT_SESSION_ID}`,
        cancel: `${origin}/reservar?cancelada=${ref.id}&t=${token}`,
      });
      await ref.update({ "pago.stripeSession": session.id });
      return res.json({ numero, url: session.url });
    } catch (error) {
      await ref.update({ estado: "cancelada", "pago.estado": "fallido", actualizada: ts() }); // libera el hueco
      throw error;
    }
  } catch (error) {
    return fail(res, error, "No se pudo hacer la reserva. Inténtalo de nuevo en unos minutos.");
  }
});

type CheckoutInput = { reservaId: string; numero: string; importe: number; nombre: string; descripcion: string; email: string; expira: Date; success: string; cancel?: string };

const checkout = (c: CheckoutInput) =>
  stripe().checkout.sessions.create({
    mode: "payment",
    locale: "es",
    customer_email: c.email,
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: c.importe, product_data: { name: c.nombre, description: c.descripcion } } }],
    metadata: { reservaId: c.reservaId, numero: c.numero },
    payment_intent_data: { metadata: { reservaId: c.reservaId, numero: c.numero } },
    expires_at: Math.floor(c.expira.getTime() / 1000),
    success_url: c.success,
    ...(c.cancel && { cancel_url: c.cancel }),
  });

// ---------- Volver de Stripe ----------

/** El cliente vuelve atrás desde Stripe sin pagar: se libera el hueco al momento en vez de esperar media hora. */
app.post("/v1/reservas/:id/abandonar", async (req, res) => {
  try {
    const ref = db.doc(`reservas/${String(req.params.id).replace(/[^A-Za-z0-9]/g, "") || "x"}`);
    const r = (await ref.get()).data();
    if (!r || r.pago?.token !== req.body?.token || r.estado !== "pendiente_pago") return res.json({ ok: true });
    if (r.pago?.stripeSession) {
      try {
        await stripe().checkout.sessions.expire(r.pago.stripeSession);
      } catch {
        return res.json({ ok: true }); // si ya se pagó o caducó, decide el aviso de Stripe
      }
    }
    await ref.update({ estado: "cancelada", "pago.estado": "abandonado", actualizada: ts() });
    return res.json({ ok: true });
  } catch (error) {
    return fail(res, error, "No se pudo cancelar el pago.");
  }
});

/** La página /reserva pregunta si el pago se completó. La URL por sí sola no demuestra nada. */
app.get("/v1/pago/:session", async (req, res) => {
  try {
    if (!/^cs_[A-Za-z0-9_]+$/.test(req.params.session)) return res.status(400).json({ error: "Pago no válido" });
    const session = await stripe().checkout.sessions.retrieve(req.params.session);
    if (session.payment_status === "paid") await markPaid(session); // por si el aviso de Stripe tarda
    const r = (await db.doc(`reservas/${session.metadata?.reservaId ?? "x"}`).get()).data();
    if (!r) return res.status(404).json({ error: "Reserva no encontrada" });
    return res.json({
      pagada: session.payment_status === "paid",
      procesando: session.status === "complete" && session.payment_status === "unpaid",
      numero: r.numero,
      fecha: r.fecha,
      hora: r.hora,
      servicio: r.servicio?.nombre,
      perro: r.perro?.nombre,
    });
  } catch (error) {
    console.error("Error al consultar el pago:", error);
    return res.status(404).json({ error: "Pago no encontrado" });
  }
});

// ---------- Enlace de pago de un paseo (desde el panel) ----------

app.post("/v1/admin/enlace/:id", async (req, res) => {
  try {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? "");
    const uid = m ? (await admin.auth().verifyIdToken(m[1]).catch(() => null))?.uid : null;
    if (!uid || !(await db.doc(`admins/${uid}`).get()).exists) return res.status(403).json({ error: "Solo para administradores" });

    const ref = db.doc(`reservas/${String(req.params.id).replace(/[^A-Za-z0-9]/g, "") || "x"}`);
    const r = (await ref.get()).data();
    if (!r) return res.status(404).json({ error: "Reserva no encontrada" });
    if (r.pago?.estado === "pagado") return res.status(400).json({ error: "Este paseo ya está pagado" });
    if (r.estado === "cancelada") return res.status(400).json({ error: "Esta reserva está cancelada" });
    if (r.pago?.enlace && r.pago?.enlaceExpira?.toDate() > new Date(Date.now() + 3600_000)) return res.json({ url: r.pago.enlace });

    const expira = new Date(Date.now() + 23 * 3600_000); // Stripe deja como mucho 24 horas
    const session = await checkout({
      reservaId: ref.id,
      numero: r.numero,
      importe: r.pago.importeCents,
      nombre: `${r.servicio?.nombre} ${r.modalidad === "grupo" ? "en grupo" : "solo"} · ${r.perro?.nombre}`,
      descripcion: `${String(r.fecha).split("-").reverse().join("/")} a las ${r.hora}`,
      email: r.cliente?.email,
      expira,
      success: `${SITE}/reserva?session_id={CHECKOUT_SESSION_ID}`,
    });
    await ref.update({ "pago.enlace": session.url, "pago.enlaceExpira": admin.firestore.Timestamp.fromDate(expira), "pago.stripeSession": session.id, actualizada: ts() });
    return res.json({ url: session.url });
  } catch (error) {
    return fail(res, error, "No se pudo crear el enlace de pago.");
  }
});

export const api = onRequest({ invoker: "public", memory: "512MiB", secrets: ["STRIPE_KEY"] }, app);

// ---------- Avisos de Stripe ----------

async function markPaid(session: Stripe.Checkout.Session) {
  const id = session.metadata?.reservaId;
  if (!id) return;
  const ref = db.doc(`reservas/${id}`);
  await db.runTransaction(async (tx) => {
    const r = (await tx.get(ref)).data();
    if (!r || r.pago?.estado === "pagado") return;
    tx.update(ref, {
      estado: r.estado === "pendiente_pago" || r.estado === "cancelada" ? "confirmada" : r.estado,
      // Si se pagó cuando el hueco ya se había soltado, puede coincidir con otra reserva: el panel lo avisa
      ...(r.estado === "cancelada" && { revisar: "Pagada estando cancelada: comprueba que la hora sigue libre" }),
      "pago.estado": "pagado",
      "pago.importeCents": session.amount_total ?? r.pago?.importeCents,
      "pago.stripePaymentIntent": typeof session.payment_intent === "string" ? session.payment_intent : null,
      "pago.prueba": session.livemode === false,
      actualizada: ts(),
    });
  });
}

/** Solo cancela reservas que esperaban ese pago para confirmarse. Un enlace de pago que caduca no cancela el paseo. */
async function markFailed(session: Stripe.Checkout.Session, motivo: string) {
  const id = session.metadata?.reservaId;
  if (!id) return;
  const ref = db.doc(`reservas/${id}`);
  await db.runTransaction(async (tx) => {
    const r = (await tx.get(ref)).data();
    if (!r) return;
    if (r.estado === "pendiente_pago") tx.update(ref, { estado: "cancelada", "pago.estado": motivo, actualizada: ts() });
    else if (r.pago?.stripeSession === session.id) tx.update(ref, { "pago.enlace": null, actualizada: ts() });
  });
}

export const stripeWebhook = onRequest({ invoker: "public", secrets: ["STRIPE_KEY", "STRIPE_WEBHOOK"] }, async (req, res) => {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(req.rawBody, req.headers["stripe-signature"] as string, process.env.STRIPE_WEBHOOK!);
  } catch (error) {
    console.error("Firma de Stripe no válida:", (error as Error).message);
    res.status(400).send("Firma no válida");
    return;
  }
  try {
    const session = event.data.object as Stripe.Checkout.Session;
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      if (session.payment_status === "paid") await markPaid(session);
      // Bizum y otros pagos que tardan: se guarda el hueco 3 días más mientras se confirma
      else if (session.metadata?.reservaId) await db.doc(`reservas/${session.metadata.reservaId}`).update({ expira: admin.firestore.Timestamp.fromMillis(Date.now() + 3 * 86400_000) });
    } else if (event.type === "checkout.session.expired") await markFailed(session, "caducado");
    else if (event.type === "checkout.session.async_payment_failed") await markFailed(session, "fallido");
    res.json({ received: true });
  } catch (error) {
    console.error("No se pudo procesar el aviso de Stripe:", error);
    res.status(500).send("Error"); // Stripe lo vuelve a intentar
  }
});
