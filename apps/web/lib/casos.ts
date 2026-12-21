import { db } from "./db";

export type Caso = { id: string; cita: string; tipo: "disputa" | "garantia" | "adicional" | "por_aprobar" | "resena"; titulo: string; detalle: string; limite: string | null; urgente: boolean };

/** Casos abiertos de un taller: lo que necesita su respuesta o está en revisión. */
export async function casosTaller(taller: string): Promise<Caso[]> {
  const [{ data: d }, { data: g }, { data: x }, { data: t }, { data: r }] = await Promise.all([
    db().from("disputes").select("id, reason, respond_by, workshop_response, booking_id, bookings!inner(workshop_id, work_order)").eq("status", "abierta").eq("bookings.workshop_id", taller),
    db().from("warranties").select("booking_id, claimed_at, claim_reason, status, bookings!inner(workshop_id, work_order)").not("claimed_at", "is", null).eq("bookings.workshop_id", taller),
    db().from("booking_extras").select("id, description, created_at, booking_id, bookings!inner(workshop_id, work_order)").eq("status", "propuesto").eq("bookings.workshop_id", taller),
    db().from("bookings").select("id, work_order, approval_deadline").eq("workshop_id", taller).eq("status", "terminada"),
    db().from("reviews").select("id, rating, booking_id, bookings!inner(workshop_id, work_order)").is("workshop_reply", null).lte("rating", 3).eq("bookings.workshop_id", taller),
  ]);
  type B = { work_order: string | null };
  const out: Caso[] = [];
  for (const v of (d ?? []) as unknown as { id: string; reason: string; respond_by: string | null; workshop_response: string | null; booking_id: string; bookings: B }[])
    out.push({ id: `d${v.id}`, cita: v.booking_id, tipo: "disputa", titulo: `Disputa · ${v.bookings.work_order ?? ""}`, detalle: v.workshop_response ? "Ya respondiste · Tallerix decide" : v.reason, limite: v.workshop_response ? null : v.respond_by, urgente: !v.workshop_response });
  for (const v of (g ?? []) as unknown as { booking_id: string; claimed_at: string; claim_reason: string; status: string | null; bookings: B }[])
    if (v.status !== "resuelta") out.push({ id: `g${v.booking_id}`, cita: v.booking_id, tipo: "garantia", titulo: `Garantía reclamada · ${v.bookings.work_order ?? ""}`, detalle: v.claim_reason, limite: new Date(new Date(v.claimed_at).getTime() + 72 * 3600e3).toISOString(), urgente: true });
  for (const v of (x ?? []) as unknown as { id: string; description: string; created_at: string; booking_id: string; bookings: B }[])
    out.push({ id: `x${v.id}`, cita: v.booking_id, tipo: "adicional", titulo: `Adicional en espera del cliente · ${v.bookings.work_order ?? ""}`, detalle: v.description, limite: new Date(new Date(v.created_at).getTime() + 24 * 3600e3).toISOString(), urgente: false });
  for (const v of t ?? []) out.push({ id: `t${v.id}`, cita: v.id, tipo: "por_aprobar", titulo: `Esperando aprobación · ${v.work_order ?? ""}`, detalle: "El cliente revisa tu trabajo", limite: v.approval_deadline, urgente: false });
  for (const v of (r ?? []) as unknown as { id: string; rating: number; booking_id: string; bookings: B }[])
    out.push({ id: `r${v.id}`, cita: v.booking_id, tipo: "resena", titulo: `Reseña de ${v.rating} ★ sin responder`, detalle: "Responder mejora tu score", limite: null, urgente: false });
  return out.sort((a, b) => Number(b.urgente) - Number(a.urgente) || (a.limite ?? "9").localeCompare(b.limite ?? "9"));
}
