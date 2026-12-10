import { PROJECT_ID, WHATSAPP_NUMERO } from "./site";

// Servicios, horario y datos de contacto que cambias desde el panel. Se leen en el servidor y se refrescan cada minuto.

type FsValue = Record<string, unknown>;
type FsDoc = { name: string; fields?: Record<string, FsValue> };

function decodeValue(v: FsValue): unknown {
  if ("arrayValue" in v) return ((v.arrayValue as { values?: FsValue[] }).values ?? []).map(decodeValue);
  if ("mapValue" in v) return decodeFields((v.mapValue as { fields?: Record<string, FsValue> }).fields ?? {});
  if ("integerValue" in v) return Number(v.integerValue);
  if ("nullValue" in v) return null;
  return Object.values(v)[0];
}
const decodeFields = (fields: Record<string, FsValue>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decodeValue(v)]));

const BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}/${path}`, { next: { revalidate: 60 } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null; // sin conexión o proyecto aún sin crear: la web sale con los textos de reserva
  }
}

export type Icono = "individual" | "personalizado" | "activo" | "cuidado";
/** Precios por hora. precioGrupoHoraCents = 0: no se hace en grupo. Duraciones en minutos, de 30 en 30. */
export type Service = {
  id: string; nombre: string; descripcion: string; etiqueta: string; icono: Icono; orden: number;
  precioGrupoHoraCents: number; precioSoloHoraCents: number; duracionMinima: number; duracionMaxima: number;
};

const ICONOS: Icono[] = ["individual", "personalizado", "activo", "cuidado"];
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const cents = (v: unknown) => (num(v) >= 100 ? Math.round(num(v)) : 0);
const halfHours = (v: unknown, def: number) => (num(v) >= 30 && num(v) <= 480 ? Math.round(num(v) / 30) * 30 : def);

/** Solo los activos y con precio: son los que se pueden reservar. */
export async function getServices(): Promise<Service[]> {
  const json = await getJson<{ documents?: FsDoc[] }>("services?pageSize=50");
  return (json?.documents ?? [])
    .map((doc) => ({ id: doc.name.slice(doc.name.lastIndexOf("/") + 1), d: decodeFields(doc.fields ?? {}) }))
    .filter(({ d }) => d.activo === true)
    .map(({ id, d }): Service => {
      const icono = ICONOS.find((i) => i === d.icono) ?? "individual";
      return {
        id,
        nombre: str(d.nombre),
        descripcion: str(d.descripcion),
        etiqueta: str(d.etiqueta),
        icono,
        precioGrupoHoraCents: cents(d.precioGrupoHoraCents),
        precioSoloHoraCents: cents(d.precioSoloHoraCents),
        duracionMinima: halfHours(d.duracionMinima, 60),
        duracionMaxima: Math.max(halfHours(d.duracionMinima, 60), halfHours(d.duracionMaxima, 180)),
        orden: num(d.orden),
      };
    })
    .filter((s) => s.nombre && s.precioSoloHoraCents > 0)
    .sort((a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, "es"));
}

export type Contacto = { whatsapp: string; telefono: string; email: string; horario: string; zonas: string };

export async function getContacto(): Promise<Contacto> {
  const json = await getJson<FsDoc>("settings/contacto");
  const d = decodeFields(json?.fields ?? {});
  // Hasta que lo pongas en el panel, se usa NEXT_PUBLIC_WHATSAPP de .env.local y, si no, WHATSAPP_NUMERO
  return { whatsapp: str(d.whatsapp) || process.env.NEXT_PUBLIC_WHATSAPP || WHATSAPP_NUMERO, telefono: str(d.telefono), email: str(d.email), horario: str(d.horario), zonas: str(d.zonas) };
}

export type AgendaPublica = { dias: Record<string, { abierto: boolean }>; diasMax: number; efectivo: boolean };

/** Lo justo para el calendario de la reserva: qué días se abre. Las horas libres las da la función. */
export async function getAgenda(): Promise<AgendaPublica> {
  const json = await getJson<FsDoc>("settings/agenda");
  const d = decodeFields(json?.fields ?? {});
  const dias: AgendaPublica["dias"] = {};
  const raw = (d.dias ?? {}) as Record<string, { abierto?: unknown }>;
  for (let i = 0; i < 7; i++) dias[i] = { abierto: typeof raw[i]?.abierto === "boolean" ? (raw[i].abierto as boolean) : i !== 0 };
  const diasMax = num(d.diasMax);
  return { dias, diasMax: diasMax >= 1 && diasMax <= 180 ? diasMax : 60, efectivo: d.efectivo !== false };
}
