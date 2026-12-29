import { db } from "./db";

export type Cita = {
  id: string;
  status: string;
  scheduled_at: string;
  price: number;
  qr_code: string;
  approval_deadline: string | null;
  checkin_at: string | null;
  completed_at: string | null;
  company_id: string | null;
  workshop_id: string;
  servicio: string;
  taller: string;
  direccion: string;
  lat: number | null;
  lng: number | null;
  telefono_taller: string | null;
  approval_status: string | null;
  work_order: string | null;
  proposed_at: string | null;
  proposed_note: string | null;
  reschedule_count: number;
  workshop_service_id: string | null;
  vehiculo: string;
  vehicle_id: string | null;
  cancelled_by: "cliente" | "empresa" | "taller" | "sistema" | "tallerix" | null;
  cancel_reason: string | null;
  cancelled_at: string | null;
};

const SELECT =
  "id, status, scheduled_at, proposed_at, proposed_note, price, qr_code, approval_deadline, checkin_at, completed_at, company_id, workshop_id, vehicle_id, cancelled_by, cancel_reason, cancelled_at, approval_status, work_order, reschedule_count, workshop_service_id," +
  " workshops(name, address, lat, lng, phone), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model, plate)";

type Fila = Omit<Cita, "servicio" | "taller" | "direccion" | "vehiculo" | "lat" | "lng" | "telefono_taller"> & {
  workshops: { name: string; address: string; lat: number | null; lng: number | null; phone: string | null } | null;
  workshop_services: { service_catalog: { name: string } | null } | null;
  vehicles: { fleet_code: string | null; brand: string; model: string; plate: string | null } | null;
};

const plana = (f: Fila): Cita => ({
  id: f.id, status: f.status, scheduled_at: f.scheduled_at, proposed_at: f.proposed_at ?? null, proposed_note: f.proposed_note ?? null, price: Number(f.price), qr_code: f.qr_code,
  approval_deadline: f.approval_deadline, checkin_at: f.checkin_at, completed_at: f.completed_at,
  company_id: f.company_id, workshop_id: f.workshop_id, vehicle_id: f.vehicle_id,
  cancelled_by: f.cancelled_by, cancel_reason: f.cancel_reason, cancelled_at: f.cancelled_at,
  servicio: f.workshop_services?.service_catalog?.name ?? "Servicio",
  taller: f.workshops?.name ?? "", direccion: f.workshops?.address ?? "",
  lat: f.workshops?.lat ?? null, lng: f.workshops?.lng ?? null, telefono_taller: f.workshops?.phone ?? null,
  approval_status: f.approval_status ?? null, work_order: f.work_order ?? null, reschedule_count: f.reschedule_count ?? 0, workshop_service_id: f.workshop_service_id ?? null,
  vehiculo: f.vehicles ? `${f.vehicles.fleet_code ? `Unidad ${f.vehicles.fleet_code} · ` : ""}${f.vehicles.brand} ${f.vehicles.model}${f.vehicles.plate ? ` · ${f.vehicles.plate}` : ""}` : "",
});

/** Citas de una empresa o de un taller. Siempre filtradas por el dueño: nunca se mezclan cuentas. */
export async function citas(filtro: { empresa?: string; taller?: string; cliente?: string; vehiculos?: string[] | null }, opciones: { activas?: boolean; limite?: number } = {}) {
  let q = db().from("bookings").select(SELECT).order("scheduled_at", { ascending: !!opciones.activas });
  if (filtro.empresa) q = q.eq("company_id", filtro.empresa);
  else if (filtro.taller) q = q.eq("workshop_id", filtro.taller);
  else if (filtro.cliente) q = q.eq("customer_profile_id", filtro.cliente).is("company_id", null);
  else return [];
  if (filtro.vehiculos) q = q.in("vehicle_id", filtro.vehiculos.length ? filtro.vehiculos : ["00000000-0000-0000-0000-000000000000"]);
  if (opciones.activas) q = q.in("status", ["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "en_disputa"]);
  const { data } = await q.limit(opciones.limite ?? 50);
  return ((data ?? []) as unknown as Fila[]).map(plana);
}

export async function cita(id: string, filtro: { empresa?: string; taller?: string; cliente?: string; vehiculos?: string[] | null }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  let q = db().from("bookings").select(SELECT).eq("id", id);
  if (filtro.empresa) q = q.eq("company_id", filtro.empresa);
  else if (filtro.taller) q = q.eq("workshop_id", filtro.taller);
  else if (filtro.cliente) q = q.eq("customer_profile_id", filtro.cliente).is("company_id", null);
  else return null;
  if (filtro.vehiculos) q = q.in("vehicle_id", filtro.vehiculos.length ? filtro.vehiculos : ["00000000-0000-0000-0000-000000000000"]);
  const { data } = await q.maybeSingle();
  return data ? plana(data as unknown as Fila) : null;
}

/** Fotos de evidencia con enlaces firmados de 1 hora (el bucket es privado). */
export async function fotos(bookingId: string) {
  const { data } = await db().from("evidence").select("id, kind, url, created_at").eq("booking_id", bookingId).order("created_at");
  const lista = data ?? [];
  const rutas = lista.filter((f) => f.url.startsWith("evidencias/")).map((f) => f.url.replace(/^evidencias\//, ""));
  const firmadas = rutas.length ? (await db().storage.from("evidencias").createSignedUrls(rutas, 3600)).data ?? [] : [];
  const mapa = new Map(firmadas.map((s) => [s.path, s.signedUrl]));
  return lista.map((f) => ({ ...f, src: mapa.get(f.url.replace(/^evidencias\//, "")) ?? null }));
}

export const esTarde = (iso: string) => new Date(iso).getTime() - Date.now() < 24 * 3600 * 1000;

export type Tarea = { id: string; position: number; label: string; done_at: string | null };
export type Adicional = { id: string; description: string; price: number; status: "propuesto" | "por_pagar" | "aprobado" | "rechazado"; created_at: string; decided_at: string | null; decided_by: string | null; evidence_url: string | null; foto: string | null };

/** Checklist y trabajos adicionales de una cita (seguimiento en vivo). */
export async function seguimiento(bookingId: string) {
  const [{ data: t }, { data: x }] = await Promise.all([
    db().from("checklist_items").select("id, position, label, done_at").eq("booking_id", bookingId).order("position"),
    db().from("booking_extras").select("id, description, price, status, created_at, decided_at, decided_by, evidence_url").eq("booking_id", bookingId).order("created_at"),
  ]);
  const lista = (x ?? []) as Adicional[];
  // Foto del adicional: puede venir de "evidencias/..." o "medios/..."
  const firmar = async (b: "evidencias" | "medios") => {
    const rutas = lista.map((a) => a.evidence_url).filter((u): u is string => !!u && u.startsWith(`${b}/`)).map((u) => u.slice(b.length + 1));
    if (!rutas.length) return new Map<string, string>();
    const { data } = await db().storage.from(b).createSignedUrls(rutas, 3600);
    return new Map((data ?? []).map((d) => [`${b}/${d.path}`, d.signedUrl]));
  };
  const [m1, m2] = await Promise.all([firmar("evidencias"), firmar("medios")]);
  return { tareas: (t ?? []) as Tarea[], adicionales: lista.map((a) => ({ ...a, price: Number(a.price), foto: a.evidence_url ? m1.get(a.evidence_url) ?? m2.get(a.evidence_url) ?? null : null })) };
}
