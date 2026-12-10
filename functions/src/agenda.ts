// Horarios y huecos libres. Lógica pura, sin Firebase: así se puede probar sin red (agenda.test.ts).

export type DayHours = { abierto: boolean; desde: string; hasta: string };

export type Agenda = {
  dias: Record<string, DayHours>; // "0" = domingo … "6" = sábado
  intervaloMin: number; // cada cuánto empieza un paseo (30 = 9:00, 9:30, 10:00…)
  paseadores: number; // personas paseando a la vez
  perrosPorGrupo: number; // perros que lleva un paseador en un paseo en grupo
  antelacionHoras: number; // no se reserva con menos antelación
  diasMax: number; // hasta cuántos días por delante se puede reservar
  efectivo: boolean; // ¿se acepta pago en efectivo?
};

// Se usa hasta que guardes tu horario desde el panel
export const DEFAULT_AGENDA: Agenda = {
  dias: {
    "0": { abierto: false, desde: "09:00", hasta: "14:00" },
    "1": { abierto: true, desde: "08:00", hasta: "20:00" },
    "2": { abierto: true, desde: "08:00", hasta: "20:00" },
    "3": { abierto: true, desde: "08:00", hasta: "20:00" },
    "4": { abierto: true, desde: "08:00", hasta: "20:00" },
    "5": { abierto: true, desde: "08:00", hasta: "20:00" },
    "6": { abierto: true, desde: "09:00", hasta: "14:00" },
  },
  intervaloMin: 30,
  paseadores: 1,
  perrosPorGrupo: 4,
  antelacionHoras: 12,
  diasMax: 60,
  efectivo: true,
};

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const FECHA = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export const isHora = (v: unknown): v is string => typeof v === "string" && HORA.test(v);
export const toMin = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
export const toHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

const int = (v: unknown, min: number, max: number, def: number) => {
  const n = typeof v === "number" ? Math.round(v) : NaN;
  return Number.isFinite(n) && n >= min && n <= max ? n : def;
};

/** Lee settings/agenda tal como venga y lo deja siempre válido. */
export function parseAgenda(raw: unknown): Agenda {
  const r = (raw ?? {}) as Record<string, unknown>;
  const dias: Record<string, DayHours> = {};
  for (const k of Object.keys(DEFAULT_AGENDA.dias)) {
    const d = ((r.dias as Record<string, unknown>)?.[k] ?? {}) as Record<string, unknown>;
    const def = DEFAULT_AGENDA.dias[k];
    const desde = isHora(d.desde) ? d.desde : def.desde;
    const hasta = isHora(d.hasta) && toMin(d.hasta) > toMin(desde) ? d.hasta : def.hasta;
    dias[k] = { abierto: typeof d.abierto === "boolean" ? d.abierto : def.abierto, desde, hasta };
  }
  return {
    dias,
    intervaloMin: [15, 30, 60].includes(r.intervaloMin as number) ? (r.intervaloMin as number) : DEFAULT_AGENDA.intervaloMin,
    paseadores: int(r.paseadores, 1, 20, DEFAULT_AGENDA.paseadores),
    perrosPorGrupo: int(r.perrosPorGrupo, 1, 10, DEFAULT_AGENDA.perrosPorGrupo),
    antelacionHoras: int(r.antelacionHoras, 0, 168, DEFAULT_AGENDA.antelacionHoras),
    diasMax: int(r.diasMax, 1, 180, DEFAULT_AGENDA.diasMax),
    efectivo: typeof r.efectivo === "boolean" ? r.efectivo : DEFAULT_AGENDA.efectivo,
  };
}

// ---------- Fechas en hora de Valencia ----------

const TZ = "Europe/Madrid";
const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function madridParts(d: Date) {
  const p = Object.fromEntries(parts.formatToParts(d).map((x) => [x.type, x.value]));
  return { fecha: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

/** "2026-12-15" + "09:30" en Valencia → instante exacto (tiene en cuenta el horario de verano). */
export function madridDate(fecha: string, hora: string): Date {
  const wanted = Date.UTC(+fecha.slice(0, 4), +fecha.slice(5, 7) - 1, +fecha.slice(8, 10), toMin(hora) / 60 | 0, toMin(hora) % 60);
  let t = wanted - 60 * 60 * 1000; // Valencia va 1 o 2 horas por delante de UTC
  for (let i = 0; i < 2; i++) {
    const p = madridParts(new Date(t));
    const seen = Date.UTC(+p.fecha.slice(0, 4), +p.fecha.slice(5, 7) - 1, +p.fecha.slice(8, 10), toMin(p.hora) / 60 | 0, toMin(p.hora) % 60);
    t += wanted - seen;
  }
  return new Date(t);
}

export const todayMadrid = (now: Date) => madridParts(now).fecha;

export function addDays(fecha: string, n: number): string {
  const d = new Date(Date.UTC(+fecha.slice(0, 4), +fecha.slice(5, 7) - 1, +fecha.slice(8, 10) + n));
  return d.toISOString().slice(0, 10);
}

/** 0 = domingo … 6 = sábado */
export const weekday = (fecha: string) => new Date(`${fecha}T12:00:00Z`).getUTCDay();

export const isRealDate = (fecha: string) => FECHA.test(fecha) && new Date(`${fecha}T12:00:00Z`).toISOString().slice(0, 10) === fecha;

// ---------- Huecos ----------

export type Modalidad = "grupo" | "solo";

/** Paseo que ya ocupa sitio ese día. unidades: 1 por perro en grupo; un paseo solo ocupa al paseador entero. */
export type Busy = { hora: string; duracionMin: number; unidades: number };

/** Plazas que ocupa un paseo: en grupo, una; solo, todas las de un paseador. */
export const unidadesDe = (modalidad: Modalidad, agenda: Agenda) => (modalidad === "solo" ? agenda.perrosPorGrupo : 1);
export type Bloqueo = { todoElDia: boolean; horas: string[] } | null;
export type Slot = { hora: string; libre: boolean };

type SlotsInput = { agenda: Agenda; fecha: string; duracionMin: number; modalidad: Modalidad; busy: Busy[]; bloqueo: Bloqueo; now: Date };

/** Todas las horas de inicio posibles de ese día, marcando cuáles se pueden reservar. */
export function slotsFor({ agenda, fecha, duracionMin, modalidad, busy, bloqueo, now }: SlotsInput): Slot[] {
  if (!isRealDate(fecha)) return [];
  const today = todayMadrid(now);
  if (fecha < today || fecha > addDays(today, agenda.diasMax)) return [];
  const day = agenda.dias[String(weekday(fecha))];
  if (!day?.abierto || bloqueo?.todoElDia) return [];

  const earliest = now.getTime() + agenda.antelacionHoras * 3600_000;
  const blocked = new Set(bloqueo?.horas ?? []);
  const taken = busy.map((b) => ({ start: toMin(b.hora), end: toMin(b.hora) + b.duracionMin, unidades: b.unidades }));
  const capacidad = agenda.paseadores * agenda.perrosPorGrupo;
  const necesita = unidadesDe(modalidad, agenda);
  const out: Slot[] = [];

  for (let start = toMin(day.desde); start + duracionMin <= toMin(day.hasta); start += agenda.intervaloMin) {
    const end = start + duracionMin;
    const hora = toHora(start);
    const tooSoon = madridDate(fecha, hora).getTime() < earliest;
    // Bloqueada si alguna media hora (o el intervalo que uses) del paseo está cerrada en el panel
    let isBlocked = false;
    for (let m = start; m < end; m += agenda.intervaloMin) if (blocked.has(toHora(m))) isBlocked = true;
    // Plazas ocupadas en el peor momento de este hueco
    const checkpoints = [start, ...taken.map((t) => t.start).filter((s) => s > start && s < end)];
    const peak = Math.max(0, ...checkpoints.map((p) => taken.filter((t) => t.start <= p && p < t.end).reduce((n, t) => n + t.unidades, 0)));
    out.push({ hora, libre: !tooSoon && !isBlocked && peak + necesita <= capacidad });
  }
  return out;
}

// ---------- Varios paseos en una reserva ----------

export type Pick = { fecha: string; hora: string };

/** Ordena por día y hora y quita repetidos. */
export const sortPicks = (picks: Pick[]) =>
  [...new Map(picks.map((p) => [`${p.fecha} ${p.hora}`, p])).values()].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora));

/** Repite cada paseo el mismo día de la semana y a la misma hora durante varias semanas (1 = sin repetir). */
export function expandWeekly(picks: Pick[], semanas: number): Pick[] {
  const out: Pick[] = [];
  for (const p of picks) for (let w = 0; w < Math.max(1, semanas); w++) out.push({ fecha: addDays(p.fecha, w * 7), hora: p.hora });
  return sortPicks(out);
}

/** ¿Se solapan dos paseos del mismo perro? Un perro no puede estar en dos paseos a la vez. */
export const overlaps = (a: Pick, b: Pick, duracionMin: number) =>
  a.fecha === b.fecha && toMin(a.hora) < toMin(b.hora) + duracionMin && toMin(b.hora) < toMin(a.hora) + duracionMin;

type PicksInput = Omit<SlotsInput, "fecha" | "busy" | "bloqueo"> & { picks: Pick[]; busyByDay: Record<string, Busy[]>; bloqueoByDay: Record<string, Bloqueo> };

/** Comprueba una lista de paseos del mismo cliente: cada uno contra lo ya reservado y contra los anteriores de la lista. */
export function checkPicks({ picks, busyByDay, bloqueoByDay, ...rest }: PicksInput): boolean[] {
  const accepted: Pick[] = [];
  return picks.map((p) => {
    if (accepted.some((a) => overlaps(a, p, rest.duracionMin))) return false;
    const mine = accepted.filter((a) => a.fecha === p.fecha).map((a) => ({ hora: a.hora, duracionMin: rest.duracionMin, unidades: unidadesDe(rest.modalidad, rest.agenda) }));
    const ok = slotsFor({ ...rest, fecha: p.fecha, busy: [...(busyByDay[p.fecha] ?? []), ...mine], bloqueo: bloqueoByDay[p.fecha] ?? null }).some((s) => s.hora === p.hora && s.libre);
    if (ok) accepted.push(p);
    return ok;
  });
}
