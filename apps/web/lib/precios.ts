import { db } from "./db";

export type PrecioAuto = { precio: number; atiende: boolean; regla: string };

/** Precio de cada servicio para un auto (reglas del taller por marca, modelo, versión y años). */
export async function preciosParaAuto(servicios: string[], vehiculo: string | null | undefined): Promise<Map<string, PrecioAuto>> {
  const m = new Map<string, PrecioAuto>();
  if (!vehiculo || !servicios.length) return m;
  const { data } = await db().rpc("precios_auto", { p_ws: servicios, p_vehicle: vehiculo });
  for (const r of (data ?? []) as { workshop_service_id: string; price: number | null; atiende: boolean; regla: string }[])
    m.set(r.workshop_service_id, { precio: Number(r.price ?? 0), atiende: r.atiende, regla: r.regla });
  return m;
}

/** Aplica los precios del auto a una lista: quita los talleres que no lo atienden y pone su precio. */
export async function conPrecioDelAuto<T extends { id: string; price: number }>(filas: T[], vehiculo: string | null | undefined): Promise<(T & { regla: string })[]> {
  const m = await preciosParaAuto(filas.map((f) => f.id), vehiculo);
  if (!m.size) return filas.map((f) => ({ ...f, regla: "general" }));
  return filas.filter((f) => m.get(f.id)?.atiende !== false).map((f) => ({ ...f, price: m.get(f.id)?.precio ?? f.price, regla: m.get(f.id)?.regla ?? "general" }));
}
