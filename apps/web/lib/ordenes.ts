import { db } from "./db";

export type Orden = {
  id: string; work_order: string | null; status: string; approval_status: string | null; scheduled_at: string; created_at: string;
  checkin_at: string | null; completed_at: string | null; approved_at: string | null; approval_at: string | null; price: number; extras: number;
  external_ref: string | null; approval_note: string | null; cancel_reason: string | null; cancelled_by: string | null;
  servicio: string; codigo: string; taller: string; unidad: string; placas: string | null; centro: string | null;
  solicito: string | null; aprobo: string | null;
};

export type FiltroOrdenes = { estado?: string; aprobacion?: string; vehiculo?: string; centro?: string; desde?: string; hasta?: string; b?: string };

/** Órdenes de trabajo de una empresa con todo el detalle (tabla del back office y Excel). */
export async function ordenesEmpresa(empresa: string, f: FiltroOrdenes, limite = 500): Promise<Orden[]> {
  let q = db().from("bookings")
    .select("id, work_order, status, approval_status, scheduled_at, created_at, checkin_at, completed_at, approved_at, approval_at, price, external_ref, approval_note, cancel_reason, cancelled_by, workshops(name), workshop_services(service_catalog(code, name)), vehicles(fleet_code, brand, model, plate), cost_centers(name), solicito:profiles!bookings_requested_by_fkey(full_name, email), aprobo:profiles!bookings_approved_by_fkey(full_name, email), booking_extras(price, status)")
    .eq("company_id", empresa).order("scheduled_at", { ascending: false }).limit(limite);
  if (f.estado) q = q.eq("status", f.estado);
  if (f.aprobacion) q = q.eq("approval_status", f.aprobacion);
  if (f.vehiculo) q = q.eq("vehicle_id", f.vehiculo);
  if (f.centro) q = q.eq("cost_center_id", f.centro);
  if (f.desde) q = q.gte("scheduled_at", `${f.desde}T00:00:00-06:00`);
  if (f.hasta) q = q.lte("scheduled_at", `${f.hasta}T23:59:59-06:00`);
  if (f.b) q = q.ilike("work_order", `%${f.b.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  type P = { full_name: string | null; email: string | null } | null;
  type F = Omit<Orden, "servicio" | "codigo" | "taller" | "unidad" | "placas" | "centro" | "solicito" | "aprobo" | "extras"> & {
    workshops: { name: string } | null; workshop_services: { service_catalog: { code: string; name: string } | null } | null;
    vehicles: { fleet_code: string | null; brand: string; model: string; plate: string | null } | null; cost_centers: { name: string } | null;
    solicito: P; aprobo: P; booking_extras: { price: number; status: string }[] | null;
  };
  const nombre = (p: P) => p?.full_name ?? p?.email ?? null;
  return ((data ?? []) as unknown as F[]).map((r) => ({
    ...r, price: Number(r.price),
    extras: (r.booking_extras ?? []).filter((x) => x.status === "aprobado").reduce((s, x) => s + Number(x.price), 0),
    servicio: r.workshop_services?.service_catalog?.name ?? "", codigo: r.workshop_services?.service_catalog?.code ?? "",
    taller: r.workshops?.name ?? "", unidad: r.vehicles ? `${r.vehicles.fleet_code ? `Unidad ${r.vehicles.fleet_code} · ` : ""}${r.vehicles.brand} ${r.vehicles.model}` : "",
    placas: r.vehicles?.plate ?? null, centro: r.cost_centers?.name ?? null, solicito: nombre(r.solicito), aprobo: nombre(r.aprobo),
  }));
}

export const APROBACION: Record<string, string> = { no_requiere: "No requiere", pendiente: "Pendiente", aprobada: "Aprobada", rechazada: "Rechazada" };
