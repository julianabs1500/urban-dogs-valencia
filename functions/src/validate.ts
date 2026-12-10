// Comprueba lo que manda el navegador. Son las mismas reglas que enseña la web (src/lib/booking.ts).
import { isHora, isRealDate, sortPicks, type Modalidad, type Pick } from "./agenda";

/** Error que se puede enseñar tal cual al cliente. */
export class BookingError extends Error {}

export const TAMANOS = ["pequeño", "mediano", "grande"] as const;
export const CARACTERES = ["tranquilo", "sociable", "nervioso", "reactivo"] as const;
/** Con este carácter no va con otros perros: solo paseo individual. */
export const SOLO_SOLO = ["nervioso", "reactivo"];

export type Perro = {
  nombre: string;
  raza: string;
  tamano: (typeof TAMANOS)[number];
  edad: string;
  caracter: (typeof CARACTERES)[number];
  cuidados: string;
};

export type Cliente = {
  nombre: string;
  email: string;
  telefono: string;
  calle: string;
  detalle: string; // piso, puerta, portal, llaves…
  cp: string;
  ubicacion: { lat: number; lng: number } | null;
};

/** tarjeta: paga ahora (solo con un paseo). efectivo: en cada paseo. enlace: le mandas un enlace de pago por cada paseo. */
export type Metodo = "tarjeta" | "efectivo" | "enlace";

export const MAX_PASEOS = 60;

export type BookingRequest = { servicioId: string; duracionMin: number; paseos: Pick[]; modalidad: Modalidad; perro: Perro; cliente: Cliente; metodo: Metodo };

/** Lista de paseos que manda el navegador: días reales, horas válidas, sin repetir. */
export function parsePaseos(raw: unknown): Pick[] {
  const list = (Array.isArray(raw) ? raw : []).map((p) => ({ fecha: text(p?.fecha, 10), hora: text(p?.hora, 5) }));
  if (!list.length) throw new BookingError("Elige al menos un día y una hora");
  if (list.length > MAX_PASEOS) throw new BookingError(`Puedes reservar hasta ${MAX_PASEOS} paseos de una vez`);
  if (list.some((p) => !isRealDate(p.fecha) || !isHora(p.hora))) throw new BookingError("Hay un día u hora no válidos");
  return sortPicks(list);
}

export const parseDuracion = (v: unknown) => {
  const n = typeof v === "number" ? Math.round(v) : NaN;
  if (!(n >= 30 && n <= 480 && n % 30 === 0)) throw new BookingError("Elige cuánto dura el paseo");
  return n;
};

const text = (v: unknown, max = 120) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const longText = (v: unknown, max = 1000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Códigos postales de la ciudad de Valencia: 46001 a 46099. */
export const inValencia = (cp: string) => /^460(0[1-9]|[1-9]\d)$/.test(cp.trim());

export function parseBooking(raw: unknown): BookingRequest {
  const b = (raw ?? {}) as Record<string, unknown>;
  const p = (b.perro ?? {}) as Record<string, unknown>;
  const c = (b.cliente ?? {}) as Record<string, unknown>;

  const servicioId = text(b.servicioId, 64);
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(servicioId)) throw new BookingError("Elige un servicio");
  const duracionMin = parseDuracion(b.duracionMin);
  const paseos = parsePaseos(b.paseos);

  const perro: Perro = {
    nombre: text(p.nombre, 60),
    raza: text(p.raza, 80),
    tamano: TAMANOS.find((t) => t === p.tamano) ?? ("" as never),
    edad: text(p.edad, 40),
    caracter: CARACTERES.find((t) => t === p.caracter) ?? "tranquilo",
    cuidados: longText(p.cuidados),
  };
  if (!perro.nombre) throw new BookingError("Escribe el nombre de tu perro");
  if (!perro.raza) throw new BookingError("Escribe la raza de tu perro (o mestizo)");
  if (!perro.tamano) throw new BookingError("Elige el tamaño de tu perro");
  if (!perro.edad) throw new BookingError("Escribe la edad de tu perro");
  const modalidad: Modalidad = b.modalidad === "grupo" ? "grupo" : b.modalidad === "solo" ? "solo" : ("" as never);
  if (!modalidad) throw new BookingError("Elige si quieres paseo en grupo o solo");
  if (modalidad === "grupo" && SOLO_SOLO.includes(perro.caracter)) throw new BookingError("Por su carácter, tu perro tiene que pasear solo");

  const cliente: Cliente = {
    nombre: text(c.nombre),
    email: text(c.email),
    telefono: text(c.telefono, 30),
    calle: text(c.calle),
    detalle: longText(c.detalle, 300),
    cp: text(c.cp, 5),
    ubicacion: null,
  };
  const digits = cliente.telefono.replace(/\D/g, "");
  if (cliente.nombre.split(" ").length < 2) throw new BookingError("Escribe tu nombre y apellidos");
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(cliente.email)) throw new BookingError("El correo no es válido");
  if (digits.length < 9 || digits.length > 15) throw new BookingError("El teléfono no es válido");
  if (cliente.calle.length < 4 || !/\d|s\/n/i.test(cliente.calle)) throw new BookingError("Falta la calle o el número");
  if (!inValencia(cliente.cp)) throw new BookingError("De momento solo paseamos en la ciudad de Valencia (códigos postales 460xx)");
  const u = (c.ubicacion ?? {}) as Record<string, unknown>;
  if (typeof u.lat === "number" && typeof u.lng === "number" && Math.abs(u.lat) <= 90 && Math.abs(u.lng) <= 180) cliente.ubicacion = { lat: u.lat, lng: u.lng };

  if (b.acepta !== true) throw new BookingError("Debes aceptar la política de privacidad y las condiciones");
  const metodo = (["tarjeta", "efectivo", "enlace"] as const).find((m) => m === b.metodo);
  if (!metodo) throw new BookingError("Elige cómo quieres pagar");
  if (metodo === "tarjeta" && paseos.length > 1) throw new BookingError("Con varios paseos, cada uno se paga por separado");

  return { servicioId, duracionMin, paseos, modalidad, perro, cliente, metodo };
}

/** Precios por hora. precioGrupoHoraCents = 0: ese servicio no se ofrece en grupo. Duraciones en minutos, de 30 en 30. */
export type Servicio = { id: string; nombre: string; precioGrupoHoraCents: number; precioSoloHoraCents: number; duracionMinima: number; duracionMaxima: number };

const cents = (v: unknown) => (typeof v === "number" && v >= 100 ? Math.round(v) : 0);
const halfHours = (v: unknown, def: number) => (typeof v === "number" && v >= 30 && v <= 480 ? Math.round(v / 30) * 30 : def);

/** Servicio de Firestore listo para reservar, o null si está oculto o le falta el precio del paseo solo. */
export function toServicio(id: string, d: Record<string, unknown> | undefined): Servicio | null {
  if (!d || d.activo !== true) return null;
  const nombre = text(d.nombre);
  const precioSoloHoraCents = cents(d.precioSoloHoraCents);
  const duracionMinima = halfHours(d.duracionMinima, 60);
  const duracionMaxima = Math.max(duracionMinima, halfHours(d.duracionMaxima, 180));
  if (!nombre || !precioSoloHoraCents) return null;
  return { id, nombre, precioGrupoHoraCents: cents(d.precioGrupoHoraCents), precioSoloHoraCents, duracionMinima, duracionMaxima };
}

/** Precio de un paseo: precio por hora × horas, redondeado al céntimo. 0 si ese servicio no se hace en grupo. */
export const precioDe = (s: Servicio, modalidad: Modalidad, duracionMin: number) =>
  Math.round(((modalidad === "grupo" ? s.precioGrupoHoraCents : s.precioSoloHoraCents) * duracionMin) / 60);
