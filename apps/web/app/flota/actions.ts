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
  // La constancia fiscal se pide antes de la primera recarga (para facturar a nombre correcto)
  const { rutasDe } = await import("@/lib/archivos");
  const csfNueva = rutasDe(form.get("csf"), u.id)[0];
  const { data: emp } = await db().from("companies").select("csf_path").eq("id", empresa.id).maybeSingle();
  if (!emp?.csf_path && !csfNueva) volver("/flota/cuenta", { e: "falta_csf" });
  if (!emp?.csf_path && csfNueva) await db().from("companies").update({ csf_path: `documentos/${csfNueva}` }).eq("id", empresa.id);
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
  anio: z.coerce.number().int().min(1900).max(new Date().getFullYear() + 1),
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
/** Invitación con código de 8 caracteres que vence en 7 días. Se manda por correo; también se acepta sola al entrar con ese correo. */
export async function invitar(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const correo = z.email().safeParse(String(form.get("correo") ?? "").trim().toLowerCase());
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120);
  const rol = String(form.get("rol"));
  if (!correo.success || !["admin", "conductor"].includes(rol)) volver("/flota/equipo", { e: "datos_invalidos" });
  await db().from("company_invites").delete().eq("company_id", empresa.id).eq("email", correo.data).is("accepted_at", null);
  const { data: token, error } = await db().rpc("crear_invitacion", { p_company: empresa.id, p_admin: u.id, p_email: correo.data, p_nombre: nombre, p_rol: rol });
  if (error) volver("/flota/equipo", { e: codigoDeError(error.message) });
  const { enviarCorreo, plantilla, escapar } = await import("@/lib/correo");
  const asunto = `${empresa.nombre} te invita a Tallerix`;
  await enviarCorreo({ para: [correo.data], asunto, html: plantilla(asunto,
    `<p>${escapar(nombre || "Hola")}, ${escapar(empresa.nombre)} te dio acceso como <b>${rol === "admin" ? "gestor de flota" : "conductor"}</b>.</p>
     <p>Tu código de invitación es:</p><p style="font-family:Menlo,monospace;font-size:26px;letter-spacing:6px;font-weight:700">${escapar(String(token))}</p>
     <p>Entra a <a href="https://tallerix.mx/entrar?destino=/registro">tallerix.mx</a> con este correo, elige “Soy conductor de una flota” y escribe el código. Vence en 7 días.</p>`) }).catch(() => null);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "invitacion_enviada", codigo: String(token) });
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
  // Baja: deja de ver la flota al instante; su historial de citas se conserva para auditoría
  await db().from("company_members").update({ active: false, removed_at: new Date().toISOString() }).eq("company_id", empresa.id).eq("profile_id", id);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "miembro_quitado" });
}

export async function cancelarInvitacion(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  await db().from("company_invites").update({ revoked_at: new Date().toISOString() }).eq("company_id", empresa.id).eq("id", String(form.get("id"))).is("accepted_at", null);
  revalidatePath("/flota/equipo");
  volver("/flota/equipo", { ok: "invitacion_cancelada" });
}

/* ---------- Centros de costo ---------- */
export async function guardarCentro(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 60);
  const id = String(form.get("id") ?? "");
  const presupuesto = Number(String(form.get("presupuesto") ?? "").replace(/[^\d.]/g, ""));
  const fila = { name: nombre, monthly_budget: presupuesto > 0 ? presupuesto : null, description: String(form.get("descripcion") ?? "").trim().slice(0, 160) || null };
  if (nombre.length < 2) volver("/flota/centros", { e: "datos_invalidos" });
  if (id) await db().from("cost_centers").update(fila).eq("id", id).eq("company_id", empresa.id);
  else await db().from("cost_centers").insert({ company_id: empresa.id, ...fila });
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
  const cp = String(form.get("cp") ?? "").trim();
  await db().from("companies").update({
    legal_name: nombre, rfc: rfc || null, tax_regime: String(form.get("regimen") ?? "").trim() || null,
    tax_zip: /^\d{5}$/.test(cp) ? cp : null, cfdi_use: String(form.get("uso_cfdi") ?? "").trim() || null,
  }).eq("id", empresa.id);
  revalidatePath("/flota");
  volver("/flota/configuracion", { ok: "empresa_guardada" });
}

/* ---------- Aprobación de citas pedidas por conductores ---------- */
export async function resolverCita(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const cita = String(form.get("cita") ?? "");
  const aprobar = form.get("decision") === "aprobar";
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || null;
  const volverA = String(form.get("volver") ?? "/flota/pendientes");
  const destino = volverA.startsWith("/flota") || volverA.startsWith("/empresa") ? volverA : "/flota/pendientes";
  if (!aprobar && !nota) volver(destino, { e: "nota_requerida" });
  const { error } = await db().rpc("empresa_resolver_cita", { p_company: empresa.id, p_admin: u.id, p_booking: cita, p_aprobar: aprobar, p_nota: nota });
  if (!error && aprobar) {
    const { avisarCliente } = await import("@/lib/avisos");
    await avisarCliente(cita, "confirmada");
  }
  revalidatePath("/flota"); revalidatePath("/empresa");
  volver(destino, error ? { e: codigoDeError(error.message) } : { ok: aprobar ? "cita_aprobada" : "cita_rechazada" });
}

/* ---------- Carga masiva de vehículos (Excel con la plantilla) ---------- */
export async function cargaMasivaVehiculos(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const archivo = form.get("archivo");
  if (!(archivo instanceof File) || !archivo.size || archivo.size > 5 * 1024 * 1024) volver("/flota/vehiculos", { e: "archivo_invalido" });
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(Buffer.from(await (archivo as File).arrayBuffer()) as unknown as ArrayBuffer); } catch { volver("/flota/vehiculos", { e: "archivo_invalido" }); }
  const ws = wb.worksheets[0];
  const cab = (ws.getRow(1).values as unknown[]).map((v) => String(v ?? "").toLowerCase().replace("*", "").trim());
  const col = (n: string) => cab.indexOf(n);
  const [{ data: centros }, { data: miembros }] = await Promise.all([
    db().from("cost_centers").select("id, name").eq("company_id", empresa.id),
    db().from("company_members").select("profile_id, profiles(email)").eq("company_id", empresa.id).eq("active", true),
  ]);
  const centro = new Map((centros ?? []).map((c) => [c.name.toLowerCase().trim(), c.id]));
  const conductor = new Map(((miembros ?? []) as unknown as { profile_id: string; profiles: { email: string } | null }[]).map((m) => [m.profiles?.email?.toLowerCase() ?? "", m.profile_id]));
  const filas: Record<string, unknown>[] = [];
  const errores: number[] = [];
  const val = (r: import("exceljs").Row, n: string) => { const i = col(n); if (i < 1) return ""; const c = r.getCell(i).value; return String((c && typeof c === "object" && "text" in c ? (c as { text: string }).text : c) ?? "").trim(); };
  ws.eachRow((r, n) => {
    if (n === 1) return;
    const marca = val(r, "marca"), modelo = val(r, "modelo"), anio = Number(val(r, "anio"));
    if (!marca && !modelo) return;
    if (marca.length < 2 || !modelo || !(anio >= 1900 && anio <= new Date().getFullYear() + 1)) { errores.push(n); return; }
    const km = Number(val(r, "km").replace(/\D/g, ""));
    filas.push({
      company_id: empresa.id, fleet_code: val(r, "unidad") || null, brand: marca, model: modelo, year: anio,
      plate: val(r, "placas").toUpperCase() || null, vin: val(r, "vin").toUpperCase().slice(0, 17) || null, mileage_km: km || null,
      cost_center_id: centro.get(val(r, "centro_de_costo").toLowerCase()) ?? null, driver_profile_id: conductor.get(val(r, "correo_conductor").toLowerCase()) ?? null,
    });
  });
  if (filas.length > 2000) volver("/flota/vehiculos", { e: "archivo_invalido" });
  if (filas.length) await db().from("vehicles").insert(filas);
  revalidatePath("/flota/vehiculos");
  volver("/flota/vehiculos", { ok: `Cargamos ${filas.length} vehículo${filas.length === 1 ? "" : "s"}.${errores.length ? ` Revisa las filas ${errores.slice(0, 10).join(", ")}: les falta marca, modelo o año válido.` : ""}` });
}

/** Agenda varias unidades con el primer horario libre de cada una. Se detiene si se acaba el saldo. */
export async function agendarMasivo(form: FormData) {
  const { u, empresa } = await requiereAdminEmpresa();
  const servicio = String(form.get("servicio") ?? "");
  const fecha = String(form.get("fecha") ?? "");
  const vehiculos = form.getAll("vehiculos").map(String).filter((v) => /^[0-9a-f-]{36}$/i.test(v)).slice(0, 200);
  if (!/^[0-9a-f-]{36}$/i.test(servicio) || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !vehiculos.length) volver("/flota/masivo", { e: "datos_invalidos" });
  const { libres } = await import("@/lib/agenda");
  const { avisarCliente } = await import("@/lib/avisos");
  let creadas = 0;
  let sinLugar = 0;
  let sinSaldo = false;
  const dia = new Date(`${fecha}T12:00:00Z`);
  for (const v of vehiculos) {
    let hecho = false;
    for (let d = 0; d < 21 && !hecho; d++) {
      const f = new Date(dia); f.setUTCDate(f.getUTCDate() + d);
      for (const h of await libres(servicio, f.toISOString().slice(0, 10))) {
        const { data, error } = await db().rpc("api_crear_cita", { p_company: empresa.id, p_vehicle: v, p_workshop_service: servicio, p_scheduled_at: h.inicio, p_requested_by: u.id });
        if (error?.message.includes("insufficient_funds")) { sinSaldo = true; break; }
        if (error) continue;
        await avisarCliente((data as { id: string }).id, "confirmada");
        creadas++; hecho = true; break;
      }
      if (sinSaldo) break;
    }
    if (sinSaldo) break;
    if (!hecho) sinLugar++;
  }
  revalidatePath("/flota/citas");
  const msg = `Agendamos ${creadas} de ${vehiculos.length} unidades.${sinLugar ? ` ${sinLugar} sin lugar en 3 semanas.` : ""}${sinSaldo ? " Se acabó el saldo disponible: carga saldo para agendar las demás." : ""}`;
  volver("/flota/citas", { ok: msg });
}

/** Reglas de la empresa: aprobación del gestor, monto máximo sin aprobación y límite mensual por conductor. */
export async function guardarReglas(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const num = (k: string) => { const n = Number(String(form.get(k) ?? "").replace(/[^\d.]/g, "")); return n > 0 ? n : null; };
  const { data: actual } = await db().from("companies").select("business_rules").eq("id", empresa.id).maybeSingle();
  await db().from("companies").update({
    requires_approval: form.get("aprobacion") === "on",
    business_rules: { ...((actual?.business_rules as object) ?? {}), aprobar_desde: num("aprobar_desde"), limite_por_cita: num("limite_cita"), limite_mensual_conductor: num("limite_conductor"), notas: String(form.get("notas") ?? "").trim().slice(0, 500) || null },
  }).eq("id", empresa.id);
  revalidatePath("/flota/configuracion");
  volver("/flota/configuracion", { ok: "guardado" });
}

/** Reenvía la misma invitación con un código nuevo y 7 días más. */
export async function reenviarInvitacion(form: FormData) {
  const { empresa } = await requiereAdminEmpresa();
  const { data: i } = await db().from("company_invites").select("email, full_name, member_role").eq("company_id", empresa.id).eq("id", String(form.get("id"))).is("accepted_at", null).maybeSingle();
  if (!i) volver("/flota/equipo", { e: "datos_invalidos" });
  const f = new FormData(); f.set("correo", i!.email); f.set("nombre", i!.full_name ?? ""); f.set("rol", i!.member_role);
  return invitar(f);
}
