"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereEmpresa, requiereParticular, requiereTaller, vehiculosVisibles } from "@/lib/sesion";
import { SIGUIENTE, avisarTrasladista, nuevoToken, type Traslado } from "@/lib/traslados";

const fechaMx = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

const Datos = z.object({
  cita: z.uuid(),
  origen: z.enum(["empresa", "mi"]),
  leg: z.enum(["ida", "vuelta"]),
  mode: z.enum(["conductor", "externo", "taller"]),
  nombre: z.string().trim().max(120).optional(),
  telefono: z.string().trim().max(30).optional(),
  correo: z.union([z.email(), z.literal("")]).optional(),
  direccion: z.string().trim().max(300).optional(),
  hora: z.string().optional(),
  notas: z.string().trim().max(500).optional(),
});

/** Empresa o particular asignan quién lleva (ida) o regresa (vuelta) el vehículo. */
export async function asignarTraslado(form: FormData) {
  const d = Datos.safeParse(Object.fromEntries(form));
  if (!d.success) redirect("/inicio?e=datos_invalidos");
  const v = d.data;
  const base = v.origen === "empresa" ? `/empresa/citas/${v.cita}` : `/mi/citas/${v.cita}`;
  let creador: string;
  let c;
  if (v.origen === "empresa") {
    const { u, empresa } = await requiereEmpresa();
    c = await cita(v.cita, { empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) });
    creador = u.id;
  } else {
    const u = await requiereParticular();
    c = await cita(v.cita, { cliente: u.id });
    creador = u.id;
  }
  if (!c) redirect(`${base}?e=sin_permiso`);
  if (!["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada"].includes(c.status)) redirect(`${base}?e=traslado_no_disponible`);
  if (v.mode === "externo" && (!v.nombre || (!v.telefono && !v.correo))) redirect(`${base}?e=traslado_faltan_datos`);
  if (v.mode === "taller" && !v.direccion) redirect(`${base}?e=traslado_falta_direccion`);

  const { data: previo } = await db().from("vehicle_transfers").select("token, pin").eq("booking_id", c.id).eq("leg", v.leg).maybeSingle();
  const fila = {
    booking_id: c.id, leg: v.leg, mode: v.mode, status: "programado",
    driver_name: v.nombre || null, driver_phone: v.telefono || null, driver_email: v.correo || null,
    pickup_address: v.leg === "ida" ? v.direccion || null : null,
    dropoff_address: v.leg === "vuelta" ? v.direccion || null : null,
    pickup_at: v.hora ? new Date(v.hora).toISOString() : null,
    notes: v.notas || null,
    token: v.mode === "externo" ? previo?.token ?? nuevoToken() : null,
    // R1 · PIN de 4 dígitos: quien entrega o recibe el auto se lo da al trasladista en persona
    pin: v.mode === "externo" ? previo?.pin ?? String(Math.floor(1000 + Math.random() * 9000)) : null,
    created_by: creador,
  };
  const { data, error } = await db().from("vehicle_transfers").upsert(fila, { onConflict: "booking_id,leg" }).select("*").single();
  if (error) redirect(`${base}?e=traslado_error`);
  if (v.mode === "externo") await avisarTrasladista(data as Traslado, c.vehiculo, c.taller, fechaMx(c.scheduled_at));
  revalidatePath(base);
  redirect(`${base}?ok=traslado`);
}

export async function quitarTraslado(form: FormData) {
  const id = z.uuid().safeParse(form.get("traslado"));
  const origen = form.get("origen") === "empresa" ? "empresa" : "mi";
  if (!id.success) redirect("/inicio?e=datos_invalidos");
  const { data: t } = await db().from("vehicle_transfers").select("id, booking_id, status").eq("id", id.data).maybeSingle();
  if (!t) redirect("/inicio?e=datos_invalidos");
  const c = origen === "empresa"
    ? await (async () => { const { u, empresa } = await requiereEmpresa(); return cita(t.booking_id, { empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) }); })()
    : await (async () => { const u = await requiereParticular(); return cita(t.booking_id, { cliente: u.id }); })();
  const base = origen === "empresa" ? `/empresa/citas/${t.booking_id}` : `/mi/citas/${t.booking_id}`;
  if (!c) redirect(`${base}?e=sin_permiso`);
  if (t.status !== "programado") redirect(`${base}?e=traslado_en_curso`);
  await db().from("vehicle_transfers").update({ status: "cancelado", token: null }).eq("id", t.id);
  revalidatePath(base);
  redirect(`${base}?ok=traslado_quitado`);
}

async function subirFotos(trasladoId: string, etapa: string, archivos: File[]) {
  const rutas: string[] = [];
  for (const [i, f] of archivos.slice(0, 4).entries()) {
    if (!f.size || !f.type.startsWith("image/")) continue;
    const ext = f.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
    const ruta = `traslados/${trasladoId}/${etapa}-${Date.now()}-${i}.${ext}`;
    const { error } = await db().storage.from("evidencias").upload(ruta, f, { contentType: f.type, upsert: false });
    if (!error) rutas.push(ruta);
  }
  return rutas;
}

async function avanzar(t: Traslado, estado: string, form: FormData, porEnlace = false) {
  const paso = SIGUIENTE[t.status];
  if (!paso || paso.estado !== estado) return "traslado_paso_invalido";
  if (porEnlace && t.pin && (estado === "recogido" || estado === "entregado") && String(form.get("pin") ?? "").trim() !== t.pin) return "traslado_pin";
  const cambio: Record<string, unknown> = { status: estado };
  if (estado === "en_camino") cambio.started_at = new Date().toISOString();
  if (estado === "recogido") {
    const km = Number(String(form.get("km") ?? "").replace(/\D/g, ""));
    const fotos = await subirFotos(t.id, "recogida", form.getAll("fotos") as File[]);
    if (!fotos.length) return "traslado_foto_requerida";
    if (porEnlace) {
      const ine = await subirFotos(t.id, "identificacion", form.getAll("identificacion") as File[]);
      if (!ine.length) return "traslado_ine";
      cambio.id_photo = ine[0];
    }
    Object.assign(cambio, { picked_up_at: new Date().toISOString(), odometer_pickup: km || null, fuel_pickup: String(form.get("gasolina") ?? "") || null, photos_pickup: [...t.photos_pickup, ...fotos] });
  }
  if (estado === "entregado") {
    const fotos = await subirFotos(t.id, "entrega", form.getAll("fotos") as File[]);
    if (!fotos.length) return "traslado_foto_requerida";
    Object.assign(cambio, { delivered_at: new Date().toISOString(), photos_delivery: [...t.photos_delivery, ...fotos] });
  }
  await db().from("vehicle_transfers").update(cambio).eq("id", t.id);
  return null;
}

/** Trasladista externo, sin cuenta: avanza con su enlace. */
export async function avanzarPorEnlace(form: FormData) {
  const token = String(form.get("token") ?? "");
  if (!/^[\w-]{8,40}$/.test(token)) redirect("/");
  const { data } = await db().from("vehicle_transfers").select("*").eq("token", token).neq("status", "cancelado").maybeSingle();
  if (!data) redirect(`/traslado/${token}`);
  const e = await avanzar(data as Traslado, String(form.get("estado") ?? ""), form, true);
  revalidatePath(`/traslado/${token}`);
  redirect(`/traslado/${token}?${e ? `e=${e}` : "ok=avance"}`);
}

/** Recolección del taller: el taller avanza el traslado desde la cita. */
export async function avanzarPorTaller(form: FormData) {
  const { taller } = await requiereTaller();
  const id = z.uuid().safeParse(form.get("traslado"));
  if (!id.success) redirect("/taller?e=datos_invalidos");
  const { data } = await db().from("vehicle_transfers").select("*, bookings!inner(workshop_id)").eq("id", id.data).maybeSingle();
  const t = data as (Traslado & { bookings: { workshop_id: string } }) | null;
  if (!t || t.bookings.workshop_id !== taller.id || t.mode !== "taller") redirect("/taller?e=sin_permiso");
  const e = await avanzar(t, String(form.get("estado") ?? ""), form);
  revalidatePath(`/taller/citas/${t.booking_id}`);
  redirect(`/taller/citas/${t.booking_id}?${e ? `e=${e}` : "ok=traslado"}`);
}
