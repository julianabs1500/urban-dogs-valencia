import { describe, expect, it } from "vitest";
import { DEFAULT_AGENDA, checkPicks, expandWeekly, madridDate, parseAgenda, slotsFor, todayMadrid, weekday, type Agenda } from "./agenda";
import { BookingError, inValencia, parseBooking, precioDe, toServicio } from "./validate";

const agenda: Agenda = { ...DEFAULT_AGENDA, antelacionHoras: 0, paseadores: 1, perrosPorGrupo: 4, intervaloMin: 30 };
// Lunes 14 de diciembre de 2026, 07:00 en Valencia (06:00 UTC)
const now = new Date("2026-12-14T06:00:00Z");
const free = (s: { hora: string; libre: boolean }[]) => s.filter((x) => x.libre).map((x) => x.hora);

describe("hora de Valencia", () => {
  it("invierno es UTC+1 y verano UTC+2", () => {
    expect(madridDate("2026-12-14", "09:30").toISOString()).toBe("2026-12-14T08:30:00.000Z");
    expect(madridDate("2026-07-01", "09:30").toISOString()).toBe("2026-07-01T07:30:00.000Z");
  });
  it("el día cambia a medianoche de Valencia, no de UTC", () => {
    expect(todayMadrid(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
  });
  it("días de la semana", () => {
    expect(weekday("2026-12-14")).toBe(1);
    expect(weekday("2026-12-13")).toBe(0);
  });
});

describe("huecos", () => {
  it("lunes de 8 a 20 con paseos de 60 min: la última hora es 19:00", () => {
    const s = slotsFor({ agenda, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: null, now });
    expect(s[0].hora).toBe("08:00");
    expect(s.at(-1)?.hora).toBe("19:00");
    expect(s.every((x) => x.libre)).toBe(true);
  });
  it("domingo cerrado, días pasados y demasiado lejanos sin horas", () => {
    expect(slotsFor({ agenda, fecha: "2026-12-13", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: null, now })).toEqual([]);
    expect(slotsFor({ agenda, fecha: "2026-12-20", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: null, now })).toEqual([]);
    expect(slotsFor({ agenda, fecha: "2027-06-01", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: null, now })).toEqual([]);
    expect(slotsFor({ agenda, fecha: "2026-02-30", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: null, now })).toEqual([]);
  });
  it("un paseo de 10:00 a 11:00 ocupa los huecos que se solapan", () => {
    const s = slotsFor({ agenda, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [{ hora: "10:00", duracionMin: 60, unidades: 4 }], bloqueo: null, now });
    const f = free(s);
    expect(f).toContain("09:00");
    expect(f).not.toContain("09:30");
    expect(f).not.toContain("10:00");
    expect(f).not.toContain("10:30");
    expect(f).toContain("11:00");
  });
  it("con 2 paseadores caben dos paseos solos a la vez, no tres", () => {
    const two = { ...agenda, paseadores: 2 };
    const one = slotsFor({ agenda: two, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [{ hora: "10:00", duracionMin: 60, unidades: 4 }], bloqueo: null, now });
    expect(free(one)).toContain("10:00");
    const full = slotsFor({ agenda: two, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [{ hora: "10:00", duracionMin: 60, unidades: 4 }, { hora: "10:30", duracionMin: 30, unidades: 4 }], bloqueo: null, now });
    expect(free(full)).not.toContain("10:00");
    expect(free(full)).toContain("09:00");
  });
  it("en grupo caben 4 perros con un paseador; un paseo solo ocupa al paseador entero", () => {
    const tres = [1, 2, 3].map(() => ({ hora: "10:00", duracionMin: 60, unidades: 1 }));
    const g = (busy: typeof tres, modalidad: "grupo" | "solo") => free(slotsFor({ agenda, fecha: "2026-12-14", duracionMin: 60, modalidad, busy, bloqueo: null, now }));
    expect(g(tres, "grupo")).toContain("10:00"); // cabe el cuarto
    expect(g([...tres, { hora: "10:00", duracionMin: 60, unidades: 1 }], "grupo")).not.toContain("10:00"); // el quinto no
    expect(g(tres, "solo")).not.toContain("10:00"); // con perros en grupo no queda paseador libre para ir solo
    expect(g([], "solo")).toContain("10:00");
  });
  it("la antelación mínima quita las horas de hoy demasiado cercanas", () => {
    const s = slotsFor({ agenda: { ...agenda, antelacionHoras: 3 }, fecha: "2026-12-14", duracionMin: 30, modalidad: "solo", busy: [], bloqueo: null, now });
    expect(free(s)[0]).toBe("10:00");
  });
  it("bloqueos del panel: día entero u horas sueltas", () => {
    expect(slotsFor({ agenda, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: { todoElDia: true, horas: [] }, now })).toEqual([]);
    const s = slotsFor({ agenda, fecha: "2026-12-14", duracionMin: 60, modalidad: "solo", busy: [], bloqueo: { todoElDia: false, horas: ["12:30"] }, now });
    expect(free(s)).not.toContain("12:00");
    expect(free(s)).not.toContain("12:30");
    expect(free(s)).toContain("13:00");
  });
  it("parseAgenda arregla datos raros", () => {
    const a = parseAgenda({ paseadores: -3, intervaloMin: 7, dias: { "1": { abierto: true, desde: "18:00", hasta: "09:00" } } });
    expect(a.paseadores).toBe(1);
    expect(a.intervaloMin).toBe(30);
    expect(a.dias["1"]).toEqual({ abierto: true, desde: "18:00", hasta: "20:00" });
  });
});

const ok = {
  servicioId: "paseo1",
  duracionMin: 60,
  paseos: [{ fecha: "2026-12-15", hora: "18:00" }, { fecha: "2026-12-14", hora: "10:00" }],
  modalidad: "grupo",
  perro: { nombre: "Toby", raza: "Mestizo", tamano: "mediano", edad: "3 años", caracter: "sociable", cuidados: "" },
  cliente: { nombre: "Ana García", email: "ana@correo.es", telefono: "600 123 456", calle: "Calle Sueca 12", detalle: "3º B", cp: "46006" },
  metodo: "tarjeta",
  acepta: true,
};

describe("reserva", () => {
  it("acepta una reserva correcta", () => {
    const b = parseBooking({ ...ok, metodo: "efectivo" });
    expect(b.perro.tamano).toBe("mediano");
    expect(b.paseos[0].fecha).toBe("2026-12-14"); // ordenados
    expect(b.cliente.ubicacion).toBeNull();
  });
  it("rechaza fuera de Valencia, sin aceptar condiciones o sin método", () => {
    expect(() => parseBooking({ ...ok, metodo: "efectivo", cliente: { ...ok.cliente, cp: "28001" } })).toThrow(BookingError);
    expect(() => parseBooking({ ...ok, metodo: "efectivo", acepta: false })).toThrow(BookingError);
    expect(() => parseBooking({ ...ok, metodo: "bitcoin" })).toThrow(BookingError);
    expect(() => parseBooking({ ...ok, metodo: "tarjeta" })).toThrow(BookingError); // varios paseos: se pagan por separado
    expect(parseBooking({ ...ok, metodo: "tarjeta", paseos: [ok.paseos[0]] }).metodo).toBe("tarjeta");
    expect(() => parseBooking({ ...ok, duracionMin: 45 })).toThrow(BookingError);
    expect(() => parseBooking({ ...ok, metodo: "efectivo", perro: { ...ok.perro, tamano: "enorme" } })).toThrow(BookingError);
  });
  it("un perro reactivo o nervioso no puede ir en grupo", () => {
    expect(() => parseBooking({ ...ok, metodo: "efectivo", perro: { ...ok.perro, caracter: "reactivo" } })).toThrow(BookingError);
    expect(parseBooking({ ...ok, metodo: "efectivo", modalidad: "solo", perro: { ...ok.perro, caracter: "reactivo" } }).modalidad).toBe("solo");
  });
  it("códigos postales de la ciudad", () => {
    expect(inValencia("46001")).toBe(true);
    expect(inValencia("46000")).toBe(false);
    expect(inValencia("46900")).toBe(false);
  });
  it("precio por hora; un servicio sin precio solo u oculto no se puede reservar", () => {
    expect(toServicio("a", { activo: true, nombre: "Paseo", precioGrupoHoraCents: 900 })).toBeNull();
    expect(toServicio("a", { activo: false, nombre: "Paseo", precioSoloHoraCents: 1320 })).toBeNull();
    const s = toServicio("a", { activo: true, nombre: "Paseo", precioGrupoHoraCents: 900, precioSoloHoraCents: 1320, duracionMinima: 30, duracionMaxima: 180 })!;
    expect(precioDe(s, "grupo", 30)).toBe(450);
    expect(precioDe(s, "solo", 120)).toBe(2640);
    expect(precioDe({ ...s, precioGrupoHoraCents: 0 }, "grupo", 60)).toBe(0);
  });
});

describe("varios paseos", () => {
  it("repetir cada semana", () => {
    const r = expandWeekly([{ fecha: "2026-12-14", hora: "09:00" }, { fecha: "2026-12-16", hora: "17:00" }], 3);
    expect(r.map((p) => p.fecha)).toEqual(["2026-12-14", "2026-12-16", "2026-12-21", "2026-12-23", "2026-12-28", "2026-12-30"]);
  });
  it("dos paseos del mismo perro no se pueden solapar, pero sí ir uno después del otro", () => {
    const base = { agenda, duracionMin: 60, modalidad: "grupo" as const, busyByDay: {}, bloqueoByDay: {}, now };
    expect(checkPicks({ ...base, picks: [{ fecha: "2026-12-14", hora: "09:00" }, { fecha: "2026-12-14", hora: "09:30" }] })).toEqual([true, false]);
    expect(checkPicks({ ...base, picks: [{ fecha: "2026-12-14", hora: "09:00" }, { fecha: "2026-12-14", hora: "18:00" }] })).toEqual([true, true]);
  });
  it("los paseos de la lista cuentan para el sitio libre y lo ya reservado también", () => {
    const base = { agenda, duracionMin: 60, modalidad: "solo" as const, bloqueoByDay: {}, now };
    const busyByDay = { "2026-12-15": [{ hora: "10:00", duracionMin: 60, unidades: 4 }] };
    expect(checkPicks({ ...base, busyByDay, picks: [{ fecha: "2026-12-14", hora: "10:00" }, { fecha: "2026-12-15", hora: "10:00" }, { fecha: "2026-12-20", hora: "10:00" }] })).toEqual([true, false, false]);
  });
});
