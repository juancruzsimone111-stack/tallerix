import { db } from "./db";

export type Pendiente = { id: string; tipo: "aprobacion" | "por_aprobar" | "adicional" | "disputa" | "garantia" | "cancelada"; titulo: string; detalle: string; monto: number | null; href: string; cita: string; fecha: string; ot: string | null; quien: string | null };

/** Todo lo que espera una acción del gestor de flota. */
export async function pendientesEmpresa(empresa: string): Promise<Pendiente[]> {
  const sel = "id, work_order, status, approval_status, scheduled_at, completed_at, price, workshops(name), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model), solicitante:profiles!bookings_requested_by_fkey(full_name, email)";
  const hace7 = new Date(Date.now() - 7 * 86400e3).toISOString();
  const [{ data: b }, { data: x }, { data: g }, { data: k }] = await Promise.all([
    db().from("bookings").select(sel).eq("company_id", empresa).or("approval_status.eq.pendiente,status.eq.terminada,status.eq.en_disputa").limit(200),
    db().from("booking_extras").select("id, description, price, created_at, bookings!inner(id, company_id, work_order, vehicles(fleet_code, brand, model))").eq("status", "propuesto").eq("bookings.company_id", empresa),
    db().from("warranties").select("claimed_at, claim_reason, status, bookings!inner(id, company_id, work_order, vehicles(fleet_code, brand, model))").not("claimed_at", "is", null).neq("status", "resuelta").eq("bookings.company_id", empresa),
    db().from("bookings").select("id, work_order, cancelled_at, cancel_reason, workshops(name), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model)").eq("company_id", empresa).eq("status", "cancelada").eq("cancelled_by", "taller").gte("cancelled_at", hace7).limit(50),
  ]);
  type V = { fleet_code: string | null; brand: string; model: string } | null;
  const unidad = (v: V) => (v ? `${v.fleet_code ? `Unidad ${v.fleet_code} · ` : ""}${v.brand} ${v.model}` : "");
  const out: Pendiente[] = [];
  for (const r of (b ?? []) as unknown as { id: string; work_order: string | null; status: string; approval_status: string; scheduled_at: string; completed_at: string | null; price: number; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: V; solicitante: { full_name: string | null; email: string | null } | null }[]) {
    const servicio = r.workshop_services?.service_catalog?.name ?? "Servicio";
    const quien = r.solicitante?.full_name ?? r.solicitante?.email ?? null;
    const base = { cita: r.id, ot: r.work_order, quien, href: `/flota/citas/${r.id}`, monto: Number(r.price) };
    if (r.approval_status === "pendiente" && r.status === "pendiente_pago")
      out.push({ ...base, id: `a-${r.id}`, tipo: "aprobacion", titulo: `${servicio} · ${unidad(r.vehicles)}`, detalle: `Pidió ${quien ?? "un conductor"} · ${r.workshops?.name ?? ""}`, fecha: r.scheduled_at });
    else if (r.status === "terminada")
      out.push({ ...base, id: `t-${r.id}`, tipo: "por_aprobar", titulo: `${servicio} terminado · ${unidad(r.vehicles)}`, detalle: "Revisa las fotos y aprueba el trabajo", fecha: r.completed_at ?? r.scheduled_at });
    else if (r.status === "en_disputa")
      out.push({ ...base, id: `d-${r.id}`, tipo: "disputa", titulo: `Disputa · ${servicio}`, detalle: unidad(r.vehicles), fecha: r.scheduled_at, monto: null });
  }
  for (const e of (x ?? []) as unknown as { id: string; description: string; price: number; created_at: string; bookings: { id: string; work_order: string | null; vehicles: V } }[])
    out.push({ id: `x-${e.id}`, tipo: "adicional", titulo: `Adicional · ${e.description}`, detalle: unidad(e.bookings.vehicles), monto: Number(e.price), href: `/flota/citas/${e.bookings.id}`, cita: e.bookings.id, fecha: e.created_at, ot: e.bookings.work_order, quien: null });
  for (const w of (g ?? []) as unknown as { claimed_at: string; claim_reason: string; bookings: { id: string; work_order: string | null; vehicles: V } }[])
    out.push({ id: `g-${w.bookings.id}`, tipo: "garantia", titulo: "Garantía reclamada", detalle: `${unidad(w.bookings.vehicles)} · ${w.claim_reason}`, monto: null, href: `/flota/citas/${w.bookings.id}`, cita: w.bookings.id, fecha: w.claimed_at, ot: w.bookings.work_order, quien: null });
  for (const c of (k ?? []) as unknown as { id: string; work_order: string | null; cancelled_at: string; cancel_reason: string | null; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: V }[])
    out.push({ id: `c-${c.id}`, tipo: "cancelada", titulo: `El taller canceló · ${c.workshop_services?.service_catalog?.name ?? "Servicio"}`, detalle: `${unidad(c.vehicles)} · ${c.workshops?.name ?? ""}${c.cancel_reason ? ` · ${c.cancel_reason}` : ""}. Se devolvió el saldo: reagenda en otro taller.`, monto: null, href: `/flota/citas/${c.id}`, cita: c.id, fecha: c.cancelled_at, ot: c.work_order, quien: null });
  const orden = { aprobacion: 0, adicional: 1, por_aprobar: 2, cancelada: 3, disputa: 4, garantia: 5 };
  return out.sort((a, b) => orden[a.tipo] - orden[b.tipo] || a.fecha.localeCompare(b.fecha));
}

export const ETIQUETA_PENDIENTE: Record<Pendiente["tipo"], string> = {
  aprobacion: "Aprobar cita", adicional: "Adicional por aprobar", por_aprobar: "Trabajo por aprobar", disputa: "Disputa abierta", garantia: "Garantía", cancelada: "Cancelada por el taller",
};
