import { db } from "./db";

export type Franja = { inicio: string; libres: number };

const mas = (f: string, d: number) => { const x = new Date(`${f}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };

/** Horarios libres de un servicio en un día (con al menos `anticipacionMin` de margen). */
export async function libres(servicio: string, fecha: string, anticipacionMin = 60): Promise<Franja[]> {
  const { data } = await db().rpc("horarios_disponibles", { p_workshop_service: servicio, p_fecha: fecha });
  const limite = Date.now() + anticipacionMin * 60_000;
  return ((data ?? []) as Franja[]).filter((x) => x.libres > 0 && new Date(x.inicio).getTime() > limite);
}

/** Primer día con lugar a partir de `desde` (incluido), buscando hasta `dias` días. */
export async function proximoDiaLibre(servicio: string, desde: string, dias = 21) {
  for (let i = 0; i <= dias; i++) {
    const f = mas(desde, i);
    const h = await libres(servicio, f);
    if (h.length) return { fecha: f, horarios: h };
  }
  return null;
}

export const diaLargo = (f: string) =>
  new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${f}T12:00:00Z`));
