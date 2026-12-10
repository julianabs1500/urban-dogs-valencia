import type { Service } from "./content";

// Modo de prueba: mientras no pongas NEXT_PUBLIC_API_URL en .env.local, la reserva funciona entera en tu navegador
// con estos servicios y precios de ejemplo. No se guarda nada ni se cobra. En la web publicada nunca se activa,
// porque allí esa variable está puesta.
export const DEMO = !process.env.NEXT_PUBLIC_API_URL;

export const DEMO_SERVICES: Service[] = [
  { id: "demo-paseo", nombre: "Paseo", descripcion: "Paseo por parques y zonas verdes adaptado a su energía y su ritmo. Tú eliges cuánto dura.", etiqueta: "El más pedido", icono: "personalizado", precioGrupoHoraCents: 900, precioSoloHoraCents: 1320, duracionMinima: 30, duracionMaxima: 180, orden: 1 },
  { id: "demo-activo", nombre: "Paseo para perros activos", descripcion: "Actividad física, exploración y estimulación para perros con mucha energía.", etiqueta: "Vitalidad y estímulo", icono: "activo", precioGrupoHoraCents: 800, precioSoloHoraCents: 1160, duracionMinima: 60, duracionMaxima: 240, orden: 2 },
  { id: "demo-cuidado", nombre: "Cuidado y atención personalizada", descripcion: "Para perros mayores, cachorros o con necesidades especiales. Siempre individual.", etiqueta: "Siempre solo", icono: "cuidado", precioGrupoHoraCents: 0, precioSoloHoraCents: 1500, duracionMinima: 60, duracionMaxima: 480, orden: 3 },
];
