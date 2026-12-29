import { auth, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { preciosParaAuto } from "@/lib/precios";

const TZ_OFFSET = "-06:00"; // CDMX sin horario de verano

function km(a: [number, number], b: [number, number]) {
  const r = (d: number) => (d * Math.PI) / 180;
  const dLat = r(b[0] - a[0]), dLng = r(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/**
 * Ofertas para un servicio en una fecha: talleres activos con precio cerrado, score y horarios libres.
 * Orden: score (calidad verificada) y luego distancia. Talleres con score < 70 no aparecen.
 */
export async function GET(req: Request) {
  const c = await auth(req, "bookings:read");
  if (isResponse(c)) return c;
  const u = new URL(req.url);
  const code = u.searchParams.get("service_code");
  const date = u.searchParams.get("date");
  const lat = Number(u.searchParams.get("lat")), lng = Number(u.searchParams.get("lng"));
  if (!code || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return fail(422, "validation_error", "Envía service_code y date (AAAA-MM-DD).");
  }

  const { data: ofertas, error } = await db()
    .from("workshop_services")
    .select("id, price, duration_min, service_catalog!inner(code, name), workshops!inner(id, name, address, lat, lng, score, tier, status, schedules(weekday, opens, closes, parallel_slots))")
    .eq("active", true)
    .eq("service_catalog.code", code)
    .eq("workshops.status", "activo")
    .gte("workshops.score", 70);
  if (error) return fail(500, "internal_error", "No se pudieron consultar las ofertas.");
  // Con vehicle_id, cada taller cotiza para esa unidad (precio por marca, modelo y versión) y se omiten los que no la atienden.
  const vehiculo = u.searchParams.get("vehicle_id");
  let precios = new Map<string, { precio: number; atiende: boolean; regla: string }>();
  if (vehiculo) {
    const { data: v } = await db().from("vehicles").select("id").eq("id", vehiculo).eq("company_id", c.company_id).maybeSingle();
    if (!v) return fail(404, "not_found", "Vehículo no encontrado.");
    precios = await preciosParaAuto((ofertas ?? []).map((o) => o.id), vehiculo);
  }

  const weekday = new Date(`${date}T12:00:00${TZ_OFFSET}`).getUTCDay();
  const inicioDia = new Date(`${date}T00:00:00${TZ_OFFSET}`), finDia = new Date(`${date}T23:59:59${TZ_OFFSET}`);
  const ids = (ofertas ?? []).map((o) => (o.workshops as unknown as { id: string }).id);
  const { data: citas } = await db()
    .from("bookings")
    .select("workshop_id, scheduled_at, workshop_services(duration_min)")
    .in("workshop_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])
    .in("status", ["confirmada", "en_taller", "en_proceso"])
    .gte("scheduled_at", inicioDia.toISOString())
    .lte("scheduled_at", finDia.toISOString());

  const ahora = Date.now() + 30 * 60_000;
  const data = (ofertas ?? []).map((o) => {
    const w = o.workshops as unknown as {
      id: string; name: string; address: string; lat: number; lng: number; score: number; tier: string;
      schedules: { weekday: number; opens: string; closes: string; parallel_slots: number }[];
    };
    const s = w.schedules.find((x) => x.weekday === weekday);
    const libres: string[] = [];
    if (s) {
      const mine = (citas ?? []).filter((b) => b.workshop_id === w.id).map((b) => {
        const ini = new Date(b.scheduled_at).getTime();
        const dur = (b.workshop_services as unknown as { duration_min: number }).duration_min;
        return [ini, ini + dur * 60_000];
      });
      let t = new Date(`${date}T${s.opens}${TZ_OFFSET}`).getTime();
      const cierre = new Date(`${date}T${s.closes}${TZ_OFFSET}`).getTime();
      while (t + o.duration_min * 60_000 <= cierre) {
        const fin = t + o.duration_min * 60_000;
        const ocupados = mine.filter(([a, b]) => a < fin && b > t).length;
        if (t >= ahora && ocupados < s.parallel_slots) libres.push(new Date(t).toISOString());
        t += 30 * 60_000;
      }
    }
    return {
      workshop_service_id: o.id,
      workshop: { id: w.id, name: w.name, address: w.address, lat: w.lat, lng: w.lng, score: Number(w.score), tier: w.tier },
      service: o.service_catalog,
      price: precios.get(o.id)?.precio ?? Number(o.price),
      currency: "MXN",
      duration_min: o.duration_min,
      distance_km: Number.isFinite(lat) && Number.isFinite(lng) && w.lat ? Math.round(km([lat, lng], [w.lat, w.lng]) * 10) / 10 : null,
      available_slots: libres,
    };
  })
    .filter((o) => o.available_slots.length && precios.get(o.workshop_service_id)?.atiende !== false)
    .sort((a, b) => b.workshop.score - a.workshop.score || (a.distance_km ?? 0) - (b.distance_km ?? 0));

  return ok({ data });
}
