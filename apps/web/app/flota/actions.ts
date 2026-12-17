"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";

function volver(ruta: string, q: Record<string, string>): never {
  redirect(`${ruta}?${new URLSearchParams(q)}`);
}

/* ---------- Cuenta corriente ---------- */
export async function solicitarRecarga(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const monto = Number(String(form.get("monto") ?? "").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(monto) || monto < 500 || monto > 5_000_000) volver("/flota/cuenta", { e: "monto_invalido" });
  const { data, error } = await db().rpc("solicitar_recarga", { p_company: empresa.id, p_amount: monto, p_profile: u.id });
  if (error) volver("/flota/cuenta", { e: codigoDeError(error.message) });
  revalidatePath("/flota/cuenta");
  volver("/flota/cuenta", { recarga: (data as { id: string }).id });
}

export async function cancelarRecarga(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const { error } = await db().rpc("cancelar_recarga", { p_company: empresa.id, p_topup: String(form.get("id")) });
  revalidatePath("/flota/cuenta");
  volver("/flota/cuenta", error ? { e: codigoDeError(error.message) } : { ok: "recarga_cancelada" });
}

/* ---------- Vehículos ---------- */
const esquemaVehiculo = z.object({
  id: z.uuid().optional().or(z.literal("")),
  unidad: z.string().trim().max(20).optional(),
  marca: z.string().trim().min(2).max(40),
  modelo: z.string().trim().min(1).max(40),
  anio: z.coerce.number().int().min(1980).max(new Date().getFullYear() + 1),
  placas: z.string().trim().toUpperCase().max(12).optional(),
  vin: z.string().trim().toUpperCase().max(17).optional(),
  km: z.coerce.number().int().min(0).max(3_000_000).optional().or(z.literal("")),
  centro: z.uuid().optional().or(z.literal("")),
  conductor: z.uuid().optional().or(z.literal("")),
});

export async function guardarVehiculo(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const v = esquemaVehiculo.safeParse(Object.fromEntries(form));
  if (!v.success) volver("/flota/vehiculos", { e: "datos_invalidos" });
  const d = v.data;
  // El centro de costo y el conductor deben ser de la misma empresa
  if (d.centro) {
    const { data } = await db().from("cost_centers").select("id").eq("id", d.centro).eq("company_id", empresa.id).maybeSingle();
    if (!data) volver("/flota/vehiculos", { e: "datos_invalidos" });
  }
  if (d.conductor) {
    const { data } = await db().from("company_members").select("profile_id").eq("company_id", empresa.id).eq("profile_id", d.conductor).maybeSingle();
    if (!data) volver("/flota/vehiculos", { e: "datos_invalidos" });
  }
  const fila = {
    fleet_code: d.unidad || null, brand: d.marca, model: d.modelo, year: d.anio, plate: d.placas || null, vin: d.vin || null,
    mileage_km: d.km === "" || d.km === undefined ? null : d.km, cost_center_id: d.centro || null, driver_profile_id: d.conductor || null,
  };
  if (d.id) await db().from("vehicles").update(fila).eq("id", d.id).eq("company_id", empresa.id);
  else await db().from("vehicles").insert({ ...fila, company_id: empresa.id });
  revalidatePath("/flota/vehiculos");
  volver("/flota/vehiculos", { ok: d.id ? "vehiculo_editado" : "vehiculo_creado" });
}

export async function archivarVehiculo(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const id = String(form.get("id"));
  const { count } = await db().from("bookings").select("id", { count: "exact", head: true })
    .eq("vehicle_id", id).in("status", ["confirmada", "en_taller", "en_proceso", "terminada", "en_disputa"]);
  if (count) volver("/flota/vehiculos", { e: "vehiculo_con_citas" });
  await db().from("vehicles").update({ archived_at: new Date().toISOString() }).eq("id", id).eq("company_id", empresa.id);
  revalidatePath("/flota/vehiculos");
  volver("/flota/vehiculos", { ok: "vehiculo_archivado" });
}

/* ---------- Equipo ---------- */
export async function invitar(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const correo = z.email().safeParse(String(form.get("correo") ?? "").trim().toLowerCase());
  const rol = String(form.get("rol"));
  if (!correo.success || !["admin", "conductor"].includes(rol)) volver("/flota/equipo", { e: "datos_invalidos" });
  // Si ya tiene cuenta, se agrega directo; si no, queda la invitación y se acepta sola al entrar
  const { data: perfil } = await db().from("profiles").select("id").eq("email", correo.data).maybeSingle();
  if (perfil) {
    await db().from("company_members").upsert({ company_id: empresa.id, profile_id: perfil.id, member_role: rol });
  } else {
    const { error } = await db().from("company_invites").upsert({ company_id: empresa.id, email: correo.data, member_role: rol, invited_by: u.id, accepted_at: null }, { onConflict: "company_id,email" });
    if (error) volver("/flota/equipo", { e: "datos_invalidos" });
  }
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: perfil ? "miembro_agregado" : "invitacion_enviada" });
}

export async function cambiarRol(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const id = String(form.get("id"));
  const rol = String(form.get("rol"));
  if (id === u.id) volver("/flota/equipo", { e: "no_a_ti_mismo" });
  if (!["admin", "conductor"].includes(rol)) volver("/flota/equipo", { e: "datos_invalidos" });
  await db().from("company_members").update({ member_role: rol }).eq("company_id", empresa.id).eq("profile_id", id);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "rol_cambiado" });
}

export async function quitarMiembro(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const id = String(form.get("id"));
  if (id === u.id) volver("/flota/equipo", { e: "no_a_ti_mismo" });
  await db().from("vehicles").update({ driver_profile_id: null }).eq("company_id", empresa.id).eq("driver_profile_id", id);
  await db().from("company_members").delete().eq("company_id", empresa.id).eq("profile_id", id);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "miembro_quitado" });
}

export async function cancelarInvitacion(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  await db().from("company_invites").delete().eq("company_id", empresa.id).eq("id", String(form.get("id"))).is("accepted_at", null);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "invitacion_cancelada" });
}

/* ---------- Centros de costo ---------- */
export async function guardarCentro(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 60);
  const id = String(form.get("id") ?? "");
  if (nombre.length < 2) volver("/flota/centros", { e: "datos_invalidos" });
  if (id) await db().from("cost_centers").update({ name: nombre }).eq("id", id).eq("company_id", empresa.id);
  else await db().from("cost_centers").insert({ company_id: empresa.id, name: nombre });
  revalidatePath("/flota/centros");
  volver("/flota/centros", { ok: id ? "centro_editado" : "centro_creado" });
}

export async function borrarCentro(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const id = String(form.get("id"));
  const [{ count: v }, { count: b }] = await Promise.all([
    db().from("vehicles").select("id", { count: "exact", head: true }).eq("cost_center_id", id),
    db().from("bookings").select("id", { count: "exact", head: true }).eq("cost_center_id", id),
  ]);
  if (v || b) volver("/flota/centros", { e: "centro_en_uso" });
  await db().from("cost_centers").delete().eq("id", id).eq("company_id", empresa.id);
  revalidatePath("/flota/centros");
  volver("/flota/centros", { ok: "centro_borrado" });
}

/* ---------- Configuración ---------- */
export async function guardarEmpresa(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const nombre = String(form.get("razon") ?? "").trim().slice(0, 160);
  const rfc = String(form.get("rfc") ?? "").trim().toUpperCase();
  if (nombre.length < 3 || (rfc && !/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/.test(rfc))) volver("/flota/configuracion", { e: "rfc_invalido" });
  await db().from("companies").update({ legal_name: nombre, rfc: rfc || null }).eq("id", empresa.id);
  revalidatePath("/flota");
  volver("/flota/configuracion", { ok: "empresa_guardada" });
}
