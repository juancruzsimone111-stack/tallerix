import { pesos } from "@/components/app";
import { db } from "./db";

export type Rango = { min: number; max: number; n: number };

/** Rango real de precios por servicio del catálogo, con los talleres activos que lo ofrecen. */
export async function rangosPorCodigo(): Promise<Record<string, Rango>> {
  const { data } = await db().from("workshop_services").select("price, service_catalog!inner(code), workshops!inner(status)")
    .eq("active", true).eq("workshops.status", "activo");
  const out: Record<string, Rango> = {};
  for (const r of (data ?? []) as unknown as { price: number; service_catalog: { code: string } }[]) {
    const c = r.service_catalog.code, p = Number(r.price);
    const x = out[c] ?? { min: p, max: p, n: 0 };
    out[c] = { min: Math.min(x.min, p), max: Math.max(x.max, p), n: x.n + 1 };
  }
  return out;
}

/** "$650 en 1 taller" o "de $650 a $900 en 4 talleres". El precio final es el de cada taller para tu auto. */
export function textoRango(r?: Rango) {
  if (!r) return "Aún sin talleres";
  const t = `${r.n} ${r.n === 1 ? "taller" : "talleres"}`;
  return r.min === r.max ? `${pesos(r.min)} en ${t}` : `de ${pesos(r.min)} a ${pesos(r.max)} en ${t}`;
}
