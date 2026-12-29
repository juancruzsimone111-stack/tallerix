"use server";

import { rfcValido } from "@/lib/rfc";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { rutasDe } from "@/lib/archivos";

function volver(ruta: string, q: Record<string, string>): never {
  redirect(`${ruta}?${new URLSearchParams(q)}`);
}

/** Precio, duración y estado de un servicio. El precio debe quedar dentro del rango del catálogo (precio cerrado y justo). */
export async function guardarServicio(form: FormData) {
  const { taller } = await requiereTaller();
  const d = z.object({
    id: z.uuid(), precio: z.coerce.number().positive(), duracion: z.coerce.number().int().min(15).max(600), activo: z.string().optional(),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/portal/servicios", { e: "datos_invalidos" });
  const { data: s } = await db().from("workshop_services").select("id, service_catalog(price_min, price_max)").eq("id", d.data.id).eq("workshop_id", taller.id).maybeSingle();
  if (!s) volver("/portal/servicios", { e: "datos_invalidos" });
  const cat = (s as unknown as { service_catalog: { price_min: number; price_max: number } }).service_catalog;
  if (d.data.precio <= 0 || d.data.precio > 200000) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
  await db().from("workshop_services").update({ price: d.data.precio, duration_min: d.data.duracion, active: d.data.activo === "on" }).eq("id", d.data.id);
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "guardado" });
}

export async function agregarServicio(form: FormData) {
  const { taller } = await requiereTaller();
  const d = z.object({ catalogo: z.uuid(), precio: z.coerce.number().positive() }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/portal/servicios", { e: "datos_invalidos" });
  const { data: cat } = await db().from("service_catalog").select("price_min, price_max, base_duration_min").eq("id", d.data.catalogo).maybeSingle();
  if (!cat) volver("/portal/servicios", { e: "datos_invalidos" });
  if (d.data.precio <= 0 || d.data.precio > 200000) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
  const { error } = await db().from("workshop_services").insert({ workshop_id: taller.id, catalog_id: d.data.catalogo, price: d.data.precio, duration_min: cat.base_duration_min, active: true });
  if (error) volver("/portal/servicios", { e: "ya_ofrecido" });
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "servicio_agregado" });
}

/** Horario semanal: un registro por día abierto. Días sin marcar quedan cerrados. */
export async function guardarHorarios(form: FormData) {
  const { taller } = await requiereTaller();
  const filas: { workshop_id: string; weekday: number; opens: string; closes: string; parallel_slots: number; buffer_min: number; lunch_start: string | null; lunch_end: string | null }[] = [];
  for (let dia = 0; dia < 7; dia++) {
    if (form.get(`abierto_${dia}`) !== "on") continue;
    const abre = String(form.get(`abre_${dia}`) ?? ""), cierra = String(form.get(`cierra_${dia}`) ?? "");
    const lugares = Number(form.get(`lugares_${dia}`) ?? 1);
    if (!/^\d{2}:\d{2}$/.test(abre) || !/^\d{2}:\d{2}$/.test(cierra) || abre >= cierra || lugares < 1 || lugares > 20) volver("/portal/horarios", { e: "horario_invalido" });
    const ci = String(form.get(`comida_ini_${dia}`) ?? ""), cf = String(form.get(`comida_fin_${dia}`) ?? "");
    const comida = /^\d{2}:\d{2}$/.test(ci) && /^\d{2}:\d{2}$/.test(cf) && ci < cf && ci > abre && cf < cierra;
    filas.push({ workshop_id: taller.id, weekday: dia, opens: abre, closes: cierra, parallel_slots: lugares, buffer_min: 0, lunch_start: comida ? ci : null, lunch_end: comida ? cf : null });
  }
  if (!filas.length) volver("/portal/horarios", { e: "horario_invalido" });
  await db().from("schedules").delete().eq("workshop_id", taller.id);
  await db().from("schedules").insert(filas);
  revalidatePath("/portal/horarios");
  volver("/portal/horarios", { ok: "guardado" });
}

export async function responderResena(form: FormData) {
  const { taller } = await requiereTaller();
  const texto = String(form.get("respuesta") ?? "").trim();
  if (texto.length < 2) volver("/portal/resenas", { e: "datos_invalidos" });
  const { error } = await db().rpc("responder_resena", { p_workshop: taller.id, p_review: String(form.get("id")), p_reply: texto.slice(0, 1000) });
  revalidatePath("/portal/resenas");
  volver("/portal/resenas", error ? { e: codigoDeError(error.message) } : { ok: "respuesta" });
}

export async function guardarTaller(form: FormData) {
  const { taller } = await requiereTaller();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120);
  const direccion = String(form.get("direccion") ?? "").trim().slice(0, 300);
  const rfc = String(form.get("rfc") ?? "").trim().toUpperCase();
  if (nombre.length < 3 || direccion.length < 8 || (rfc && !rfcValido(rfc))) volver("/portal/perfil", { e: "rfc_invalido" });
  await db().from("workshops").update({ name: nombre, address: direccion, rfc: rfc || null }).eq("id", taller.id);
  revalidatePath("/portal");
  volver("/portal/perfil", { ok: "guardado" });
}

/** Guarda en bloque los cambios ya confirmados por el taller en el resumen. */
export async function guardarServicios(form: FormData) {
  const { taller } = await requiereTaller();
  let lista: { id: string; precio: number; duracion: number; cupo: number | null; stock: number | null; activo: boolean }[] = [];
  try { lista = JSON.parse(String(form.get("cambios") ?? "[]")); } catch { volver("/portal/servicios", { e: "datos_invalidos" }); }
  for (const c of lista.slice(0, 300)) {
    if (!/^[0-9a-f-]{36}$/i.test(c.id) || !(c.precio > 0 && c.precio <= 200000) || !(c.duracion >= 15 && c.duracion <= 1440)) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
    await db().from("workshop_services").update({
      price: c.precio, duration_min: c.duracion, max_per_day: c.cupo && c.cupo > 0 ? Math.round(c.cupo) : null,
      stock: c.stock !== null && c.stock >= 0 ? Math.round(c.stock) : null, active: !!c.activo,
    }).eq("id", c.id).eq("workshop_id", taller.id);
  }
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: `Publicamos ${lista.length} cambio${lista.length === 1 ? "" : "s"}.` });
}

/** Alta de un servicio del catálogo, uno propio o una pieza/repuesto, con foto de referencia. */
export async function altaServicio(form: FormData) {
  const { u, taller } = await requiereTaller();
  const tipo = form.get("tipo") === "repuesto" ? "repuesto" : "servicio";
  const precio = Number(String(form.get("precio") ?? "").replace(/[^\d.]/g, ""));
  if (!(precio > 0 && precio <= 200000)) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
  let catalogo = String(form.get("catalogo") ?? "");
  let duracion = Number(form.get("duracion") ?? 60) || 60;
  if (!catalogo) {
    const nombre = String(form.get("nombre") ?? "").trim().slice(0, 80);
    if (nombre.length < 3) volver("/portal/servicios", { e: "datos_invalidos" });
    const { data: nuevo, error } = await db().from("service_catalog").insert({
      code: `T${taller.id.slice(0, 4).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`, name: nombre,
      category: tipo === "repuesto" ? "Repuestos" : String(form.get("categoria") ?? "Otros").slice(0, 40) || "Otros",
      base_duration_min: tipo === "repuesto" ? 15 : duracion, price_min: precio * 0.8, price_max: precio * 1.2, workshop_id: taller.id,
    }).select("id").single();
    if (error || !nuevo) volver("/portal/servicios", { e: "datos_invalidos" });
    catalogo = nuevo.id;
  } else {
    const { data: cat } = await db().from("service_catalog").select("base_duration_min").eq("id", catalogo).maybeSingle();
    if (!cat) volver("/portal/servicios", { e: "datos_invalidos" });
    duracion = Number(form.get("duracion")) || cat.base_duration_min;
  }
  const foto = rutasDe(form.get("foto"), u.id)[0];
  const cupo = Number(form.get("cupo")) || null;
  const stock = form.get("stock") === "" || form.get("stock") === null ? null : Number(form.get("stock"));
  const { error } = await db().from("workshop_services").insert({
    workshop_id: taller.id, catalog_id: catalogo, price: precio, duration_min: tipo === "repuesto" ? 15 : duracion, active: true,
    kind: tipo, max_per_day: tipo === "repuesto" ? null : cupo, stock: tipo === "repuesto" ? stock : null, photo_path: foto ? `medios/${foto}` : null,
    notes: String(form.get("notas") ?? "").trim().slice(0, 300) || null,
  });
  if (error) volver("/portal/servicios", { e: "ya_ofrecido" });
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "servicio_agregado" });
}

export async function agregarCierre(form: FormData) {
  const { taller } = await requiereTaller();
  const desde = String(form.get("desde") ?? ""), hasta = String(form.get("hasta") ?? "") || desde;
  const motivo = String(form.get("motivo") ?? "").trim().slice(0, 80) || "Cerrado";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(desde) || hasta < desde) volver("/portal/horarios", { e: "datos_invalidos" });
  const dias: { workshop_id: string; fecha: string; motivo: string }[] = [];
  for (let d = new Date(`${desde}T12:00:00Z`); d.toISOString().slice(0, 10) <= hasta && dias.length < 60; d.setUTCDate(d.getUTCDate() + 1)) dias.push({ workshop_id: taller.id, fecha: d.toISOString().slice(0, 10), motivo });
  const { count } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("workshop_id", taller.id).in("status", ["confirmada", "pendiente_pago"]).gte("scheduled_at", `${desde}T00:00:00-06:00`).lte("scheduled_at", `${hasta}T23:59:59-06:00`);
  await db().from("workshop_closures").upsert(dias, { onConflict: "workshop_id,fecha" });
  revalidatePath("/portal/horarios");
  volver("/portal/horarios", { ok: count ? `Guardamos el cierre. Ojo: tienes ${count} cita(s) en esas fechas; reprográmalas o cancélalas.` : "Guardamos el cierre. Esos días no se ofrecerán horarios." });
}

export async function quitarCierre(form: FormData) {
  const { taller } = await requiereTaller();
  await db().from("workshop_closures").delete().eq("workshop_id", taller.id).eq("fecha", String(form.get("fecha")));
  revalidatePath("/portal/horarios");
  volver("/portal/horarios", { ok: "guardado" });
}

/* ---------- Talleres de la red, fotos y perfil público ---------- */
export async function guardarPerfilTaller(form: FormData) {
  const { u, taller } = await requiereTaller();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120);
  const direccion = String(form.get("direccion") ?? "").trim().slice(0, 300);
  const rfc = String(form.get("rfc") ?? "").trim().toUpperCase();
  if (nombre.length < 3 || direccion.length < 8 || (rfc && !rfcValido(rfc))) volver("/portal/perfil", { e: "rfc_invalido" });
  const lat = Number(form.get("lat")), lng = Number(form.get("lng"));
  const tel = String(form.get("telefono") ?? "").replace(/\D/g, "").slice(-10);
  await db().from("workshops").update({
    name: nombre, address: direccion, rfc: rfc || null, phone: tel || null,
    description: String(form.get("descripcion") ?? "").trim().slice(0, 600) || null,
    specialties: String(form.get("especialidades") ?? "").split(",").map((x) => x.trim()).filter(Boolean).slice(0, 12),
    tax_regime: String(form.get("regimen") ?? "").trim() || null, tax_zip: /^\d{5}$/.test(String(form.get("cp") ?? "")) ? String(form.get("cp")) : null,
    ...(lat && lng ? { lat, lng, location_confirmed_at: new Date().toISOString() } : {}),
  }).eq("id", taller.id);
  for (const kind of ["exterior", "interior", "equipo"] as const) {
    const rutas = rutasDe(form.get(`fotos_${kind}`), u.id);
    if (rutas.length) await db().from("workshop_photos").insert(rutas.map((p) => ({ workshop_id: taller.id, kind, path: `medios/${p}` })));
  }
  revalidatePath("/portal");
  volver("/portal/perfil", { ok: "guardado" });
}

export async function quitarFotoTaller(form: FormData) {
  const { taller } = await requiereTaller();
  await db().from("workshop_photos").delete().eq("id", String(form.get("id"))).eq("workshop_id", taller.id);
  revalidatePath("/portal/perfil");
  volver("/portal/perfil", { ok: "guardado" });
}

/** Nueva sucursal de la red: queda en revisión y hereda el equipo y el RFC del taller principal. */
export async function agregarSucursal(form: FormData) {
  const { u, taller } = await requiereTaller();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120);
  const direccion = String(form.get("direccion") ?? "").trim().slice(0, 300);
  const lat = Number(form.get("lat")), lng = Number(form.get("lng"));
  if (nombre.length < 3 || direccion.length < 8 || !lat || !lng) volver("/portal/perfil", { e: "ubicacion_requerida" });
  const { data: base } = await db().from("workshops").select("rfc, legal_name, parent_workshop_id, tax_regime, tax_zip").eq("id", taller.id).single();
  const padre = base?.parent_workshop_id ?? taller.id;
  const { data: nuevo, error } = await db().from("workshops").insert({
    owner_profile_id: u.id, name: nombre, address: direccion, lat, lng, location_confirmed_at: new Date().toISOString(),
    rfc: base?.rfc, legal_name: base?.legal_name, tax_regime: base?.tax_regime, tax_zip: base?.tax_zip, parent_workshop_id: padre,
    phone: String(form.get("telefono") ?? "").replace(/\D/g, "").slice(-10) || null, status: "pendiente", tier: "estandar", is_demo: false,
  }).select("id").single();
  if (error || !nuevo) volver("/portal/perfil", { e: "datos_invalidos" });
  const { data: equipo } = await db().from("workshop_members").select("profile_id, member_role").eq("workshop_id", padre);
  const filas = [{ workshop_id: nuevo.id, profile_id: u.id, member_role: "dueno" }, ...(equipo ?? []).filter((m) => m.profile_id !== u.id).map((m) => ({ workshop_id: nuevo.id, profile_id: m.profile_id, member_role: m.member_role }))];
  await db().from("workshop_members").upsert(filas, { onConflict: "workshop_id,profile_id" });
  const { data: horario } = await db().from("schedules").select("weekday, opens, closes, parallel_slots, buffer_min, lunch_start, lunch_end").eq("workshop_id", taller.id);
  if (horario?.length) await db().from("schedules").insert(horario.map((h) => ({ ...h, workshop_id: nuevo.id })));
  revalidatePath("/portal/perfil");
  volver("/portal/perfil", { ok: "Sucursal creada y enviada a revisión. Cámbiate a ella para cargar sus fotos, servicios y horarios." });
}

export async function cambiarTaller(form: FormData) {
  const { u } = await requiereTaller();
  const id = String(form.get("id"));
  if (!u.talleres.some((t) => t.id === id)) volver("/portal/perfil", { e: "sin_permiso" });
  const { cookies } = await import("next/headers");
  (await cookies()).set("tlx_taller", id, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  redirect("/portal");
}

/* ---------- Equipo del taller con roles ---------- */
const ROLES_TALLER = ["dueno", "administrador", "operador", "disputas", "finanzas"];
export async function invitarAlTaller(form: FormData) {
  const { u, taller } = await requiereTaller();
  if (!["dueno", "administrador"].includes(taller.rol)) volver("/portal/equipo", { e: "sin_permiso" });
  const correo = z.email().safeParse(String(form.get("correo") ?? "").trim().toLowerCase());
  const rol = String(form.get("rol"));
  if (!correo.success || !ROLES_TALLER.includes(rol) || rol === "dueno") volver("/portal/equipo", { e: "datos_invalidos" });
  const { data: perfil } = await db().from("profiles").select("id").eq("email", correo.data).maybeSingle();
  if (perfil) await db().from("workshop_members").upsert({ workshop_id: taller.id, profile_id: perfil.id, member_role: rol }, { onConflict: "workshop_id,profile_id" });
  else await db().from("workshop_invites").insert({ workshop_id: taller.id, email: correo.data, member_role: rol, invited_by: u.id });
  const { enviarCorreo, plantilla, escapar } = await import("@/lib/correo");
  await enviarCorreo({ para: [correo.data], asunto: `${taller.nombre} te invita a Tallerix`, html: plantilla(`${taller.nombre} te invita a Tallerix`, `<p>Te dieron acceso al back office de <b>${escapar(taller.nombre)}</b>. Entra a <a href="https://tallerix.mx/entrar">tallerix.mx</a> con este correo.</p>`) }).catch(() => null);
  revalidatePath("/portal/equipo");
  volver("/portal/equipo", { ok: perfil ? "miembro_agregado" : "invitacion_enviada" });
}

export async function cambiarRolTaller(form: FormData) {
  const { u, taller } = await requiereTaller();
  if (!["dueno", "administrador"].includes(taller.rol)) volver("/portal/equipo", { e: "sin_permiso" });
  const id = String(form.get("id")), rol = String(form.get("rol"));
  if (id === u.id) volver("/portal/equipo", { e: "no_a_ti_mismo" });
  if (form.get("quitar") === "si") await db().from("workshop_members").delete().eq("workshop_id", taller.id).eq("profile_id", id).neq("member_role", "dueno");
  else if (ROLES_TALLER.includes(rol) && rol !== "dueno") await db().from("workshop_members").update({ member_role: rol }).eq("workshop_id", taller.id).eq("profile_id", id);
  revalidatePath("/portal/equipo");
  volver("/portal/equipo", { ok: "guardado" });
}

/** Cuenta para recibir pagos: la da de alta el dueño; Tallerix la revisa antes del primer pago. */
export async function guardarCuentaBanco(form: FormData) {
  const { u, taller } = await requiereTaller();
  const ruta = String(form.get("volver") ?? "/portal/cobros").startsWith("/taller") ? "/taller/cobros" : "/portal/cobros";
  if (taller.rol !== "dueno" && !u.esAdmin) volver(ruta, { e: "sin_permiso" });
  const { validarClabe } = await import("@/lib/pagos-taller");
  const titular = String(form.get("titular") ?? "").trim();
  const rfc = String(form.get("rfc") ?? "").trim().toUpperCase();
  const c = validarClabe(String(form.get("clabe") ?? ""));
  if (titular.length < 3) volver(ruta, { e: "campo_titular" });
  if (!rfcValido(rfc)) volver(ruta, { e: "campo_rfc" });
  if (!c.ok) volver(ruta, { e: "clabe_invalida" });
  const prueba = rutasDe(form.get("comprobante"), u.id);
  if (!prueba.length) volver(ruta, { e: "campo_comprobante" });
  await db().from("workshop_bank_accounts").update({ status: "reemplazada" }).eq("workshop_id", taller.id).in("status", ["pendiente", "rechazada"]);
  const { error } = await db().from("workshop_bank_accounts").insert({
    workshop_id: taller.id, holder_name: titular.slice(0, 120), rfc, clabe: c.clabe, bank_name: c.banco, proof_path: `documentos/${prueba[0]}`, created_by: u.id,
  });
  if (error) { console.error("cuenta_banco", error.message); volver(ruta, { e: "desconocido" }); }
  const { enviarCorreo, plantilla, escapar } = await import("@/lib/correo");
  await enviarCorreo({ para: (process.env.CONTACTO_DESTINO ?? "hola@tallerix.mx").split(",").map((x) => x.trim()), asunto: "Cuenta bancaria por verificar",
    html: plantilla("Cuenta bancaria por verificar", `<p>${escapar(taller.nombre)} cargó su cuenta ${escapar(c.banco)} terminación ${c.clabe.slice(-4)}.</p><p><a href="https://tallerix.mx/admin/pagos">Revisarla</a></p>`) }).catch(() => null);
  revalidatePath(ruta);
  volver(ruta, { ok: "cuenta_enviada" });
}

/** Precio por auto para un servicio: marca, y opcionalmente modelo, versión y años. Sin precio + "no atiendo" = ese auto no ve el servicio. */
export async function guardarPrecioAuto(form: FormData) {
  const { taller } = await requiereTaller();
  const d = z.object({
    servicio: z.uuid(), marca: z.string().trim().min(2).max(40), modelo: z.string().trim().max(60).optional(), version: z.string().trim().max(60).optional(),
    desde: z.coerce.number().int().min(1900).max(2100).optional().or(z.literal("")), hasta: z.coerce.number().int().min(1900).max(2100).optional().or(z.literal("")),
    precio: z.coerce.number().positive().max(500000).optional().or(z.literal("")), no_atiende: z.string().optional(),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/portal/servicios", { e: "datos_invalidos" });
  const { data: s } = await db().from("workshop_services").select("id").eq("id", d.data.servicio).eq("workshop_id", taller.id).maybeSingle();
  if (!s) volver("/portal/servicios", { e: "datos_invalidos" });
  const noAtiende = d.data.no_atiende === "on";
  const precio = d.data.precio === "" || d.data.precio === undefined ? null : d.data.precio;
  if (!noAtiende && !precio) volver("/portal/servicios", { e: "precio_requerido", abrir: d.data.servicio });
  const anio = (v: number | "" | undefined) => (v === "" || v === undefined ? null : v);
  const { error } = await db().from("workshop_service_prices").insert({
    workshop_service_id: d.data.servicio, brand: d.data.marca, model: d.data.modelo || null, version: d.data.version || null,
    year_from: anio(d.data.desde), year_to: anio(d.data.hasta), price: noAtiende ? null : precio, not_served: noAtiende,
  });
  if (error) volver("/portal/servicios", { e: "datos_invalidos", abrir: d.data.servicio });
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "precio_auto", abrir: d.data.servicio });
}

export async function quitarPrecioAuto(form: FormData) {
  const { taller } = await requiereTaller();
  const id = String(form.get("id") ?? "");
  const { data: r } = await db().from("workshop_service_prices").select("id, workshop_service_id, workshop_services!inner(workshop_id)").eq("id", id).maybeSingle();
  const dueno = (r as unknown as { workshop_services: { workshop_id: string } } | null)?.workshop_services.workshop_id === taller.id;
  if (r && dueno) await db().from("workshop_service_prices").delete().eq("id", id);
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "guardado", abrir: String(r?.workshop_service_id ?? "") });
}

/** Piezas que incluye un servicio (el cliente las ve en la tarjeta del taller). */
export async function guardarPiezas(form: FormData) {
  const { taller } = await requiereTaller();
  const id = String(form.get("servicio") ?? "");
  const piezas = String(form.get("piezas") ?? "").split(",").map((x) => x.trim().slice(0, 80)).filter(Boolean).slice(0, 12);
  await db().from("workshop_services").update({ parts_included: piezas }).eq("id", id).eq("workshop_id", taller.id);
  revalidatePath("/portal/servicios");
  redirect(`/portal/servicios?ok=guardado&abrir=${id}`);
}
