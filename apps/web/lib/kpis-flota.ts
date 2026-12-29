import { db } from "./db";

/** Indicadores de flota (E6): días fuera de servicio, flota activa hoy, y preventivos al día. */
export async function kpisFlota(empresa: string, desde: string, hasta: string, flota: number) {
  const [{ data: citas }, { data: enTaller }, { data: autos }] = await Promise.all([
    db().from("bookings").select("vehicle_id, checkin_at, completed_at, price, status").eq("company_id", empresa)
      .gte("scheduled_at", `${desde}T00:00:00-06:00`).lte("scheduled_at", `${hasta}T23:59:59-06:00`).not("checkin_at", "is", null),
    db().from("bookings").select("vehicle_id").eq("company_id", empresa).in("status", ["en_taller", "en_proceso", "terminada", "en_disputa"]),
    db().from("vehicles").select("id, mileage_km").eq("company_id", empresa).is("archived_at", null).limit(500),
  ]);
  const horas = (citas ?? []).reduce((t, c) => t + Math.max(0, (new Date(c.completed_at ?? new Date().toISOString()).getTime() - new Date(c.checkin_at!).getTime()) / 3600_000), 0);
  const fuera = new Set((enTaller ?? []).map((b) => b.vehicle_id)).size;
  // Preventivos al día: unidades sin servicio vencido según su historial y kilometraje
  const ids = (autos ?? []).slice(0, 60).map((a) => a.id);
  const estados = await Promise.all(ids.map(async (id) => ((await db().rpc("proximos_servicios", { p_vehicle: id })).data ?? []) as { urgencia: string }[]));
  const alDia = estados.filter((l) => !l.some((x) => x.urgencia === "vencido")).length;
  // Costo por km (oculto hasta integrar telemetría: FLOTA_COSTO_KM=1). Hoy usa el kilometraje de recepción de cada visita.
  let costoKm: number | null = null;
  if (process.env.FLOTA_COSTO_KM === "1") {
    const { data: rec } = await db().from("bookings").select("vehicle_id, reception_km, price, status").eq("company_id", empresa).not("reception_km", "is", null)
      .gte("scheduled_at", `${desde}T00:00:00-06:00`).lte("scheduled_at", `${hasta}T23:59:59-06:00`);
    const porAuto = new Map<string, number[]>();
    for (const r of rec ?? []) porAuto.set(r.vehicle_id, [...(porAuto.get(r.vehicle_id) ?? []), Number(r.reception_km)]);
    const km = [...porAuto.values()].reduce((t, l) => t + (Math.max(...l) - Math.min(...l)), 0);
    const gasto = (rec ?? []).filter((r) => r.status === "aprobada").reduce((t, r) => t + Number(r.price), 0);
    costoKm = km > 0 ? gasto / km : null;
  }
  return {
    costoKm,
    diasFuera: Math.round((horas / 24) * 10) / 10,
    flotaActiva: flota ? Math.round(((flota - fuera) / flota) * 100) : 100,
    enTaller: fuera,
    preventivos: ids.length ? Math.round((alDia / ids.length) * 100) : 100,
  };
}
