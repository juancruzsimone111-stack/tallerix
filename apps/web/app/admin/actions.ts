"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { requiereStaff } from "@/lib/staff";
import { guardarMedia } from "@/lib/media";
import { reembolsarCita, reembolsarMonto } from "@/lib/reembolsos";

function volver(ruta: string, q: Record<string, string>): never {
  redirect(`${ruta}?${new URLSearchParams(q)}`);
}

/** Acredita o rechaza una recarga SPEI (después de verla en el banco). */
export async function resolverRecarga(form: FormData) {
  const u = await requiereStaff("recargas");
  // El botón Rechazar manda decision=rechazar además del valor por defecto
  const aprobar = !form.getAll("decision").includes("rechazar");
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || null;
  if (!aprobar && !nota) volver("/admin/recargas", { e: "nota_requerida" });
  const { error } = await db().rpc("resolver_recarga", { p_topup: String(form.get("id")), p_admin: u.id, p_aprobar: aprobar, p_note: nota });
  revalidatePath("/admin");
  volver("/admin/recargas", error ? { e: codigoDeError(error.message) } : { ok: aprobar ? "acreditada" : "rechazada" });
}

export async function resolverDisputa(form: FormData) {
  const u = await requiereStaff("disputas");
  const decision = String(form.get("decision"));
  const reembolso = Number(form.get("reembolso") ?? 0) || 0;
  const nota = String(form.get("nota") ?? "").trim().slice(0, 1000);
  if (nota.length < 5) volver("/admin/disputas", { e: "nota_requerida" });
  await guardarMedia({ cita: String(form.get("cita")), sujeto: "disputa", usuario: u.id, rol: "tallerix", valor: form.get("medios") });
  const cita = String(form.get("cita"));
  const { error } = await db().rpc("resolver_disputa", { p_booking: cita, p_admin: u.id, p_decision: decision, p_refund: reembolso, p_note: nota });
  // Devolución real en Stripe (la base solo registra el estado)
  if (!error && decision === "cliente") await reembolsarCita(cita);
  if (!error && decision === "parcial") await reembolsarMonto(cita, reembolso);
  revalidatePath("/admin");
  volver("/admin/disputas", error ? { e: codigoDeError(error.message) } : { ok: "resuelta" });
}

export async function cambiarTaller(form: FormData) {
  await requiereStaff("talleres");
  const estado = String(form.get("estado"));
  const nivel = String(form.get("nivel"));
  const id = String(form.get("id"));
  if (!["pendiente", "activo", "suspendido", "rechazado"].includes(estado) || !["estandar", "premium", "elite"].includes(nivel)) volver("/admin/talleres", { e: "datos_invalidos" });
  const manual = form.get("nivel_manual") === "on";
  await db().from("workshops").update({ status: estado, tier: nivel, tier_locked: manual }).eq("id", id);
  revalidatePath("/admin/talleres");
  volver(`/admin/talleres/${id}`, { ok: "guardado" });
}

/** Revisión del alta: aprobar (activa y arranca 30 días sin comisión) o pedir cambios / rechazar con nota. */
export async function revisarTaller(form: FormData) {
  const u = await requiereStaff("talleres");
  const id = String(form.get("id"));
  const decision = String(form.get("decision"));
  const nota = String(form.get("nota") ?? "").trim().slice(0, 600) || null;
  if (decision !== "aprobar" && !nota) volver(`/admin/talleres/${id}`, { e: "nota_requerida" });
  if (decision === "aprobar") await db().rpc("aprobar_taller", { p_workshop: id, p_admin: u.id, p_nota: nota });
  else await db().from("workshops").update({ status: decision === "rechazar" ? "rechazado" : "pendiente", review_note: nota }).eq("id", id);
  const { data: t } = await db().from("workshops").select("name, profiles!workshops_owner_profile_id_fkey(email)").eq("id", id).maybeSingle();
  const correo = (t as unknown as { name: string; profiles: { email: string } | null } | null)?.profiles?.email;
  if (correo) {
    const { enviarCorreo, plantilla, escapar } = await import("@/lib/correo");
    const asunto = decision === "aprobar" ? "Tu taller ya está activo en Tallerix" : decision === "rechazar" ? "Tu registro en Tallerix no fue aprobado" : "Necesitamos algunos ajustes en tu registro";
    const cuerpo = decision === "aprobar"
      ? `<p>¡Listo! <b>${escapar(t!.name)}</b> ya aparece para clientes y flotas. Tus primeros 30 días son sin comisión.</p><p>Carga tus servicios, precios y horarios en <a href="https://tallerix.mx/portal/servicios">tu back office</a>.</p>`
      : `<p>Revisamos <b>${escapar(t!.name)}</b>.</p><p><b>Nota del equipo:</b> ${escapar(nota ?? "")}</p><p>Puedes corregirlo desde <a href="https://tallerix.mx/portal/perfil">tu perfil</a>.</p>`;
    await enviarCorreo({ para: [correo], asunto, html: plantilla(asunto, cuerpo) }).catch(() => null);
  }
  revalidatePath("/admin/talleres");
  volver(`/admin/talleres/${id}`, { ok: decision === "aprobar" ? "Taller aprobado y avisado por correo." : "Nota enviada al taller por correo." });
}

export async function resolverGarantia(form: FormData) {
  const u = await requiereStaff("garantias");
  const nota = String(form.get("nota") ?? "").trim().slice(0, 600);
  if (nota.length < 5) volver("/admin/garantias", { e: "nota_requerida" });
  await db().from("warranties").update({ status: "resuelta", resolution_note: `${nota} — ${u.nombre ?? u.email}` }).eq("booking_id", String(form.get("cita")));
  revalidatePath("/admin/garantias");
  volver("/admin/garantias", { ok: "Garantía marcada como resuelta." });
}

export async function atenderContacto(form: FormData) {
  const u = await requiereStaff("contactos");
  const id = String(form.get("id"));
  const estado = String(form.get("estado"));
  if (!["nuevo", "en_proceso", "atendido", "descartado"].includes(estado)) volver("/admin/contactos", { e: "datos_invalidos" });
  const { data: c } = await db().from("contact_leads").select("notes").eq("id", id).maybeSingle();
  const nota = String(form.get("nota") ?? "").trim().slice(0, 500);
  const fecha = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  await db().from("contact_leads").update({
    status: estado, category: String(form.get("categoria") ?? "") || null, assigned_to: String(form.get("responsable") ?? "") || null,
    notes: nota ? `${c?.notes ? `${c.notes}\n` : ""}${fecha} · ${u.nombre ?? u.email}: ${nota}` : c?.notes ?? null,
    resolved_at: ["atendido", "descartado"].includes(estado) ? new Date().toISOString() : null,
  }).eq("id", id);
  revalidatePath("/admin/contactos");
  volver("/admin/contactos", { ok: "guardado" });
}

export async function autorizarTarjeta(form: FormData) {
  await requiereStaff("empresas");
  await db().from("companies").update({ card_allowed: form.get("tarjeta") === "si" }).eq("id", String(form.get("id")));
  revalidatePath("/admin/empresas");
  volver("/admin/empresas", { ok: "1" });
}

export async function emitirFacturaTaller(form: FormData) {
  await requiereStaff("facturacion");
  const taller = String(form.get("taller")), tipo = String(form.get("tipo")) === "penalizacion" ? "penalizacion" : "comision", mes = String(form.get("mes"));
  const total = Number(form.get("total"));
  const { data: t } = await db().from("workshops").select("name, legal_name, rfc, tax_regime, tax_zip, profiles!workshops_owner_profile_id_fkey(email)").eq("id", taller).maybeSingle();
  const w = t as unknown as { name: string; legal_name: string | null; rfc: string; tax_regime: string; tax_zip: string; profiles: { email: string } | null } | null;
  if (!w?.rfc || !w.tax_regime || !w.tax_zip || !(total > 0)) volver(`/admin/facturacion?mes=${mes}`, { e: "datos_invalidos" });
  const { emitirFactura } = await import("@/lib/facturapi");
  const r = await emitirFactura({ cliente: { razon: w!.legal_name ?? w!.name, rfc: w!.rfc, regimen: w!.tax_regime, cp: w!.tax_zip, correo: w!.profiles?.email }, concepto: `${tipo === "comision" ? "Comisión por intermediación Tallerix" : "Penalización por cancelación"} · ${mes}`, total, referencia: `${taller}-${mes}-${tipo}` });
  await db().from("workshop_invoices").upsert({ workshop_id: taller, period: mes, kind: tipo, total, facturapi_id: "id" in r ? r.id : null, status: "id" in r ? "emitida" : "error", error: "error" in r ? r.error : null }, { onConflict: "workshop_id,period,kind" });
  revalidatePath("/admin/facturacion");
  volver(`/admin/facturacion?mes=${mes}`, "id" in r ? { ok: "Factura emitida." } : { e: "desconocido" });
}

export async function guardarAyuda(form: FormData) {
  await requiereStaff("ayuda");
  const id = String(form.get("id") ?? "");
  const fila = {
    audience: String(form.get("audiencia")), kind: form.get("tipo") === "guia" ? "guia" : "faq",
    title: String(form.get("titulo") ?? "").trim().slice(0, 160), body: String(form.get("cuerpo") ?? "").trim().slice(0, 8000),
    position: Number(form.get("orden")) || 0, active: form.get("activo") === "on",
  };
  if (fila.title.length < 3 || fila.body.length < 3) volver("/admin/ayuda", { e: "datos_invalidos" });
  if (id) await db().from("help_articles").update(fila).eq("id", id); else await db().from("help_articles").insert(fila);
  revalidatePath("/admin/ayuda"); revalidatePath("/ayuda");
  volver("/admin/ayuda", { ok: "guardado" });
}

export async function borrarAyuda(form: FormData) {
  await requiereStaff("ayuda");
  await db().from("help_articles").delete().eq("id", String(form.get("id")));
  revalidatePath("/admin/ayuda");
  volver("/admin/ayuda", { ok: "guardado" });
}

/* ---------- Equipo de Tallerix ---------- */
export async function invitarStaff(form: FormData) {
  const u = await requiereStaff("equipo");
  const correo = String(form.get("correo") ?? "").trim().toLowerCase();
  const rol = String(form.get("rol"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo) || !["superadmin", "operaciones", "soporte", "finanzas", "comercial"].includes(rol)) volver("/admin/equipo", { e: "datos_invalidos" });
  const { data: p } = await db().from("profiles").select("id").eq("email", correo).maybeSingle();
  if (p) await db().from("tallerix_staff").upsert({ profile_id: p.id, staff_role: rol, invited_by: u.id, active: true });
  else await db().from("staff_invites").insert({ email: correo, staff_role: rol, invited_by: u.id });
  const { enviarCorreo, plantilla } = await import("@/lib/correo");
  await enviarCorreo({ para: [correo], asunto: "Te invitaron al equipo de Tallerix", html: plantilla("Bienvenido al equipo de Tallerix", `<p>Te dieron acceso al Portal Tallerix. Entra con este correo en <a href="https://tallerix.mx/entrar?destino=/admin">tallerix.mx</a>.</p>`) }).catch(() => null);
  revalidatePath("/admin/equipo");
  volver("/admin/equipo", { ok: p ? "miembro_agregado" : "invitacion_enviada" });
}

export async function cambiarStaff(form: FormData) {
  const u = await requiereStaff("equipo");
  const id = String(form.get("id"));
  if (id === u.id) volver("/admin/equipo", { e: "no_a_ti_mismo" });
  if (form.get("quitar") === "si") await db().from("tallerix_staff").update({ active: false }).eq("profile_id", id);
  else await db().from("tallerix_staff").update({ staff_role: String(form.get("rol")), active: true }).eq("profile_id", id);
  revalidatePath("/admin/equipo");
  volver("/admin/equipo", { ok: "guardado" });
}

/** Verifica o rechaza la cuenta bancaria de un taller (después de revisar la carátula). */
export async function revisarCuentaBanco(form: FormData) {
  const u = await requiereStaff("pagos");
  const ok = !form.getAll("decision").includes("rechazar");
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || null;
  if (!ok && !nota) volver("/admin/transferencias", { e: "nota_requerida" });
  const { error } = await db().rpc("verificar_cuenta_banco", { p_cuenta: String(form.get("id")), p_admin: u.id, p_ok: ok, p_nota: nota });
  revalidatePath("/admin/transferencias");
  volver("/admin/transferencias", error ? { e: codigoDeError(error.message) } : { ok: ok ? "cuenta_verificada" : "cuenta_rechazada" });
}

/** Marca como transferidos los pagos de un lote SPEI, con la clave de rastreo de cada uno. */
export async function marcarTransferidos(form: FormData) {
  await requiereStaff("pagos");
  const ids = form.getAll("pago").map(String);
  if (!ids.length) volver("/admin/transferencias", { e: "sin_seleccion" });
  const lote = `L${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  let hechos = 0;
  for (const id of ids) {
    const clave = String(form.get(`rastreo_${id}`) ?? "").trim().toUpperCase().slice(0, 30);
    if (!clave) continue;
    const { error } = await db().from("workshop_payouts").update({ status: "pagado", tracking_key: clave, paid_at: new Date().toISOString(), batch: lote })
      .eq("id", id).in("status", ["programado", "en_proceso"]);
    if (!error) hechos++;
  }
  revalidatePath("/admin/transferencias");
  volver("/admin/transferencias", hechos ? { ok: "transferidos", n: String(hechos) } : { e: "rastreo_requerido" });
}

/** Marca un pago como fallido (el banco lo devolvió) para corregir la cuenta y reprogramarlo. */
export async function marcarFallido(form: FormData) {
  await requiereStaff("pagos");
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || "Devuelto por el banco";
  await db().from("workshop_payouts").update({ status: "fallido", note: nota }).eq("id", String(form.get("id")));
  revalidatePath("/admin/transferencias");
  volver("/admin/transferencias", { ok: "pago_fallido" });
}

/** Alta asistida: arma el link de registro con los datos ya llenos y se lo manda al taller. */
export async function altaAsistida(form: FormData) {
  await requiereStaff("talleres");
  const v = (k: string) => String(form.get(k) ?? "").trim().slice(0, 200);
  const correo = v("correo").toLowerCase(), tel = v("telefono").replace(/\D/g, "").slice(-10);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || tel.length !== 10 || v("taller").length < 3 || v("rfc").length < 12) volver("/admin/talleres/asistida", { e: "datos_invalidos" });
  const destino = `/registro/taller?${new URLSearchParams({ v_nombre: v("nombre"), v_telefono: tel, v_taller: v("taller"), v_razon: v("razon"), v_rfc: v("rfc").toUpperCase(), v_direccion: v("direccion") })}`;
  const { enviarCorreo, plantilla, escapar } = await import("@/lib/correo");
  const url = `https://tallerix.mx/entrar?destino=${encodeURIComponent(destino)}`;
  await enviarCorreo({ para: correo, asunto: "Tu alta en Tallerix ya está casi lista", html: plantilla("Tu alta en Tallerix ya está casi lista",
    `<p>Hola ${escapar(v("nombre"))}, ya llenamos los datos de <b>${escapar(v("taller"))}</b>. Solo falta que confirmes la ubicación, subas tu constancia fiscal y unas fotos del taller.</p>
     <p><a href="${url}" style="display:inline-block;background:#0E1726;color:#F5F3EE;padding:12px 18px;text-decoration:none;font-weight:600">Terminar mi alta</a></p>
     <p style="font-size:13px;color:#5B6472">Entra con este correo (${escapar(correo)}); te mandamos un código de 6 dígitos.</p>`) }).catch(() => null);
  volver("/admin/talleres/asistida", { ok: "Listo: mandamos el link al taller.", link: destino, tel });
}
