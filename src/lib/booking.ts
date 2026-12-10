// Datos de la reserva en el navegador. Las mismas comprobaciones que hace el servidor (functions/src/validate.ts).

export type LatLng = { lat: number; lng: number };

export const TAMANOS = [
  { id: "pequeño", label: "Pequeño", hint: "hasta 10 kg" },
  { id: "mediano", label: "Mediano", hint: "10 a 25 kg" },
  { id: "grande", label: "Grande", hint: "más de 25 kg" },
] as const;

export const CARACTERES = [
  { id: "tranquilo", label: "Tranquilo" },
  { id: "sociable", label: "Sociable y juguetón" },
  { id: "nervioso", label: "Nervioso o miedoso" },
  { id: "reactivo", label: "Reactivo con otros perros" },
] as const;

/** Con este carácter va solo, nunca con otros perros (igual que en functions/src/validate.ts). */
export const SOLO_SOLO = ["nervioso", "reactivo"];
export type Modalidad = "grupo" | "solo";

export type Perro = { nombre: string; raza: string; tamano: string; edad: string; caracter: string; cuidados: string };
export type Cliente = { nombre: string; email: string; telefono: string; calle: string; detalle: string; cp: string; ubicacion: LatLng | null };
/** tarjeta: paga ahora (solo con un paseo). efectivo: en cada paseo. enlace: te mandamos un enlace de pago por cada paseo. */
export type Metodo = "tarjeta" | "efectivo" | "enlace";
export type Pick = { fecha: string; hora: string };

export type Draft = {
  servicioId: string;
  duracionMin: number;
  modalidad: Modalidad;
  picks: Pick[]; // los días y horas que marca el cliente
  semanas: number; // 1 = sin repetir
  perro: Perro;
  cliente: Cliente;
  metodo: Metodo;
};

export const emptyDraft: Draft = {
  servicioId: "",
  duracionMin: 60,
  modalidad: "grupo",
  picks: [],
  semanas: 1,
  perro: { nombre: "", raza: "", tamano: "", edad: "", caracter: "tranquilo", cuidados: "" },
  cliente: { nombre: "", email: "", telefono: "", calle: "", detalle: "", cp: "", ubicacion: null },
  metodo: "tarjeta",
};

/** Códigos postales de la ciudad de Valencia: 46001 a 46099. */
export const inValencia = (cp: string) => /^460(0[1-9]|[1-9]\d)$/.test(cp.trim());

export type Errors = Partial<Record<string, string>>;

export function checkPerro(p: Perro): Errors {
  const e: Errors = {};
  if (!p.nombre.trim()) e.nombre = "Escribe su nombre.";
  if (!p.raza.trim()) e.raza = "Escribe la raza, o mestizo.";
  if (!p.tamano) e.tamano = "Elige su tamaño.";
  if (!p.edad.trim()) e.edad = "Escribe su edad, aunque sea aproximada.";
  return e;
}

export function checkCliente(c: Cliente): Errors {
  const e: Errors = {};
  const digits = c.telefono.replace(/\D/g, "");
  if (c.nombre.trim().split(/\s+/).length < 2) e.nombre = "Escribe tu nombre y apellidos.";
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(c.email.trim())) e.email = "Revisa el correo, no parece válido.";
  if (digits.length < 9 || digits.length > 15) e.telefono = "Escribe un teléfono de 9 cifras.";
  if (c.calle.trim().length < 4) e.calle = "Escribe la calle y el número.";
  else if (!/\d|s\/n/i.test(c.calle)) e.calle = "Falta el número. Si no tiene, escribe s/n.";
  if (!inValencia(c.cp)) e.cp = "De momento solo paseamos en la ciudad de Valencia (460xx).";
  return e;
}

type Precios = { precioGrupoHoraCents: number; precioSoloHoraCents: number };

/** Precio de un paseo: precio por hora × horas (igual que en functions/src/validate.ts). 0 si ese servicio no se hace en grupo. */
export const precioDe = (s: Precios, m: Modalidad, duracionMin: number) => Math.round(((m === "grupo" ? s.precioGrupoHoraCents : s.precioSoloHoraCents) * duracionMin) / 60);

/** Duraciones que se pueden elegir: cada media hora hasta 2 h y luego cada hora. */
export function duraciones(s: { duracionMinima: number; duracionMaxima: number }) {
  const out: number[] = [];
  for (let m = s.duracionMinima; m <= s.duracionMaxima; m += 30) if (m <= 120 || m % 60 === 0) out.push(m);
  return out;
}

export const euros = (cents: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

export const duracion = (min: number) => (min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`);

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-12-15" → "martes 15 de diciembre" */
export function fechaLarga(fecha: string) {
  const d = new Date(`${fecha}T12:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/** Días que se pueden elegir, a partir de hoy en Valencia. */
export function proximosDias(diasMax: number, now = new Date()) {
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(now);
  const base = Date.UTC(+hoy.slice(0, 4), +hoy.slice(5, 7) - 1, +hoy.slice(8, 10), 12);
  return Array.from({ length: Math.min(diasMax, 60) + 1 }, (_, i) => {
    const d = new Date(base + i * 86400_000);
    return { fecha: d.toISOString().slice(0, 10), dia: d.getUTCDay(), num: d.getUTCDate(), mes: MESES[d.getUTCMonth()].slice(0, 3), semana: DIAS[d.getUTCDay()].slice(0, 3) };
  });
}
