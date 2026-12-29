"use server";
import { motivoDe } from "@/components/transparencia";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { clasificar, clasificarPorPalabras } from "@/lib/ia";
import { requiereParticular, requiereUsuario } from "@/lib/sesion";
import { avisarCliente } from "@/lib/avisos";
import { SITIO, modoStripe, stripe } from "@/lib/stripe";
import { reembolsarCita } from "@/lib/reembolsos";
import { guardarMedia } from "@/lib/media";
import { rutasDe } from "@/lib/archivos";


const ETIQ = ["puntual", "prolijo", "rapido", "amable", "buen_precio", "explico_bien"];
const etiquetas = (f: FormData) => f.getAll("tags").map(String).filter((t) => ETIQ.includes(t));

function volver(ruta: string, q: Record<string, string>): never {
  redirect(`${ruta}?${new URLSearchParams(q)}`);
}

const auto = z.object({
  marca: z.string().trim().min(2).max(40),
  modelo: z.string().trim().min(1).max(40),
  anio: z.coerce.number().int().min(1900).max(new Date().getFullYear() + 1),
  placas: z.string().trim().toUpperCase().max(12).optional(),
  km: z.coerce.number().int().min(0).max(3_000_000).optional().or(z.literal("")),
  vin: z.string().trim().toUpperCase().regex(/^([A-HJ-NPR-Z0-9]{17})?$/).optional(),
  coleccion: z.literal("on").optional(),
});

/** Alta de cliente particular con su primer auto. */
export async function registrarParticular(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({ nombre: z.string().trim().min(2).max(120), telefono: z.string().trim().transform((t) => t.replace(/\D/g, "")).pipe(z.string().regex(/^\d{10}$/)) })
    .and(auto).safeParse(Object.fromEntries(form));
  if (form.get("acepto") !== "on") volver("/registro/particular", { e: "acepta_terminos" });
  if (!d.success) volver("/registro/particular", { e: "registro_invalido" });
  const v = d.data;
  const { data: autoId, error } = await db().rpc("registrar_particular", {
    p_profile: u.id, p_nombre: v.nombre, p_telefono: v.telefono, p_marca: v.marca, p_modelo: v.modelo, p_anio: v.anio,
    p_placas: v.placas ?? "", p_km: v.km === "" || v.km === undefined ? null : v.km,
  });
  if (error) volver("/registro/particular", { e: codigoDeError(error.message) });
  if (autoId) await db().from("vehicles").update({ vin: v.vin || null, is_classic: v.coleccion === "on" }).eq("id", autoId as string);
  await db().from("profiles").update({ terms_accepted_at: new Date().toISOString(), terms_version: "2026-12" }).eq("id", u.id);
  redirect("/mi?bienvenida=1");
}

export async function agregarAuto(form: FormData) {
  const u = await requiereParticular();
  const d = auto.safeParse(Object.fromEntries(form));
  if (!d.success) volver("/mi/autos", { e: "datos_invalidos" });
  await db().from("vehicles").insert({
    owner_profile_id: u.id, brand: d.data.marca, model: d.data.modelo, year: d.data.anio,
    plate: d.data.placas || null, vin: d.data.vin || null, mileage_km: d.data.km === "" || d.data.km === undefined ? null : d.data.km,
    is_classic: d.data.coleccion === "on",
  });
  revalidatePath("/mi/autos");
  volver("/mi/autos", { ok: "vehiculo_creado" });
}

export async function quitarAuto(form: FormData) {
  const u = await requiereParticular();
  const id = String(form.get("id"));
  const { count } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("vehicle_id", id)
    .in("status", ["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "en_disputa"]);
  if (count) volver("/mi/autos", { e: "vehiculo_con_citas" });
  await db().from("vehicles").update({ archived_at: new Date().toISOString() }).eq("id", id).eq("owner_profile_id", u.id).is("company_id", null);
  revalidatePath("/mi/autos");
  volver("/mi/autos", { ok: "vehiculo_archivado" });
}

/** Agente clasificador: de la descripción del problema al servicio del catálogo. */
export async function diagnosticar(form: FormData) {
  const u = await requiereParticular();
  const autoId = String(form.get("auto") ?? "");
  const descripcion = String(form.get("descripcion") ?? "").trim();
  if (descripcion.length < 8) volver("/mi/diagnostico", { auto: autoId, e: "descripcion_corta" });
  const { data: v } = await db().from("vehicles").select("brand, model, year, mileage_km").eq("id", autoId).eq("owner_profile_id", u.id).maybeSingle();
  if (!v) volver("/mi/diagnostico", { e: "vehicle_not_found" });
  try {
    // Siempre intenta con la IA; sin saldo o sin respuesta, orienta por palabras clave
    const r = await clasificar({ descripcion: descripcion.slice(0, 1000), vehiculo: v }).catch(() => clasificarPorPalabras(descripcion));
    // Registro de la decisión del agente (auditoría de IA)
    await db().from("ai_decisions").insert({ agent: "clasificador", subject_type: "vehicle", subject_id: autoId, input: { descripcion, vehiculo: v }, output: r, confidence: r.confianza, model: r.modelo, outcome: r.umbral, escalated: r.umbral === "catalogo" });
    volver("/mi/diagnostico", { auto: autoId, codigo: r.codigo, conf: String(Math.round(r.confianza * 100)), razon: r.razon.slice(0, 240), alt: r.alternativas.join(",") });
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect de Next
    console.error("ia", e instanceof Error ? e.message : e);
    volver("/mi/diagnostico", { auto: autoId, e: "ia_no_disponible" });
  }
}

export async function agendarParticular(form: FormData) {
  const u = await requiereParticular();
  const d = z.object({ auto: z.uuid(), servicio: z.uuid(), inicio: z.iso.datetime({ offset: true }) })
    .safeParse({ auto: form.get("auto"), servicio: form.get("servicio"), inicio: form.get("inicio") });
  if (!d.success) volver("/mi", { e: "datos_invalidos" });
  const { data, error } = await db().rpc("crear_cita_particular", { p_profile: u.id, p_vehicle: d.data.auto, p_workshop_service: d.data.servicio, p_scheduled_at: d.data.inicio });
  if (error) volver("/mi/agendar", { auto: d.data.auto, servicio: d.data.servicio, e: codigoDeError(error.message) });
  redirect(`/mi/citas/${(data as { id: string }).id}`);
}

async function miCita(form: FormData) {
  const u = await requiereParticular();
  const c = await cita(String(form.get("cita") ?? ""), { cliente: u.id });
  if (!c) redirect("/mi/citas");
  return { u, c };
}

/** Mientras Stripe no esté conectado, solo el equipo de Tallerix puede simular el pago para probar el flujo. */
export async function simularPago(form: FormData) {
  const { u, c } = await miCita(form);
  if (!u.esAdmin) volver(`/mi/citas/${c.id}`, { e: "pago_no_disponible" });
  const { error } = await db().rpc("confirmar_pago_cita", { p_booking: c.id, p_provider_ref: `prueba_${Date.now()}` });
  if (!error) await avisarCliente(c.id, "confirmada");
  revalidatePath("/mi");
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "pagada" });
}

export async function cancelarParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const motivo = motivoDe(form);
  if (!motivo && c.status === "confirmada") volver(`/mi/citas/${c.id}`, { e: "motivo_requerido" });
  const { error } = await db().rpc("cancelar_cita_particular", { p_profile: u.id, p_booking: c.id, p_reason: motivo });
  if (!error) await reembolsarCita(c.id);
  revalidatePath("/mi");
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "cancelada" });
}

export async function aprobarParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const { error } = await db().rpc("api_aprobar_cita", { p_booking: c.id, p_actor: `cliente:${u.id}` });
  revalidatePath("/mi");
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "aprobada" });
}

export async function disputarParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 10) volver(`/mi/citas/${c.id}`, { e: "respuesta_corta" });
  if (!rutasDe(form.get("medios"), u.id).length) volver(`/mi/citas/${c.id}`, { e: "evidencia_requerida" });
  const { error } = await db().rpc("disputa_particular", { p_profile: u.id, p_booking: c.id, p_reason: motivo.slice(0, 2000) });
  if (!error) await guardarMedia({ cita: c.id, sujeto: "disputa", usuario: u.id, rol: "cliente", valor: form.get("medios") });
  revalidatePath("/mi");
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "disputa" });
}

export async function calificarParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const estrellas = Number(form.get("estrellas"));
  if (!(estrellas >= 1 && estrellas <= 5)) volver(`/mi/citas/${c.id}`, { e: "datos_invalidos" });
  const fotosResena = rutasDe(form.get("medios"), u.id);
  const evidencia = fotosResena.length ? `medios/${fotosResena[0]}` : null;
  if (estrellas <= 2 && !evidencia) volver(`/mi/citas/${c.id}`, { e: "resena_requiere_foto" });
  const { error } = await db().rpc("calificar_particular", {
    p_profile: u.id, p_booking: c.id, p_rating: estrellas, p_comment: String(form.get("comentario") ?? "").slice(0, 1000), p_evidence_url: evidencia,
  });
  if (!error && etiquetas(form).length) await db().from("reviews").update({ tags: etiquetas(form) }).eq("booking_id", c.id);
  if (!error) await guardarMedia({ cita: c.id, sujeto: "resena", usuario: u.id, rol: "cliente", valor: form.get("medios") });
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "calificada" });
}

export async function garantiaParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 10) volver(`/mi/citas/${c.id}`, { e: "datos_invalidos" });
  if (!rutasDe(form.get("medios"), u.id).length) volver(`/mi/citas/${c.id}`, { e: "evidencia_requerida" });
  const { error } = await db().rpc("garantia_particular", { p_profile: u.id, p_booking: c.id, p_reason: motivo });
  if (!error) await guardarMedia({ cita: c.id, sujeto: "garantia", usuario: u.id, rol: "cliente", valor: form.get("medios") });
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "garantia" });
}

export async function resolverExtraParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const { data, error } = await db().rpc("resolver_extra", { p_extra: String(form.get("extra")), p_aprobar: form.get("aprobar") === "si", p_actor: `cliente:${u.id}` });
  revalidatePath(`/mi/citas/${c.id}`);
  const estado = (data as { status?: string } | null)?.status ?? "rechazado";
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: `extra_${estado}` });
}

/** Mientras Stripe no esté conectado, solo el equipo de Tallerix puede simular el cobro del adicional. */
export async function simularPagoExtra(form: FormData) {
  const { u, c } = await miCita(form);
  if (!u.esAdmin) volver(`/mi/citas/${c.id}`, { e: "pago_no_disponible" });
  const { error } = await db().rpc("confirmar_pago_extra", { p_extra: String(form.get("extra")), p_provider_ref: `prueba_${Date.now()}` });
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, error ? { e: codigoDeError(error.message) } : { ok: "extra_aprobado" });
}

async function autoPropio(form: FormData) {
  const u = await requiereParticular();
  const id = String(form.get("auto") ?? "");
  const { data } = await db().from("vehicles").select("id").eq("id", id).eq("owner_profile_id", u.id).is("company_id", null).maybeSingle();
  if (!data) redirect("/mi/autos");
  return data.id as string;
}

export async function agregarRecordatorio(form: FormData) {
  const id = await autoPropio(form);
  const d = z.object({ tipo: z.enum(["verificacion", "refrendo", "seguro", "servicio", "licencia", "otro"]), fecha: z.iso.date(), nota: z.string().trim().max(120).optional() })
    .safeParse({ tipo: form.get("tipo"), fecha: form.get("fecha"), nota: form.get("nota") || undefined });
  if (!d.success) volver(`/mi/autos/${id}`, { e: "datos_invalidos" });
  await db().from("vehicle_reminders").insert({ vehicle_id: id, kind: d.data.tipo, due_date: d.data.fecha, note: d.data.nota ?? null });
  revalidatePath(`/mi/autos/${id}`);
  volver(`/mi/autos/${id}`, { ok: "guardado" });
}

export async function completarRecordatorio(form: FormData) {
  const id = await autoPropio(form);
  await db().from("vehicle_reminders").update({ done_at: new Date().toISOString() }).eq("id", String(form.get("id"))).eq("vehicle_id", id);
  revalidatePath(`/mi/autos/${id}`);
  volver(`/mi/autos/${id}`, { ok: "guardado" });
}

export async function guardarDatosAuto(form: FormData) {
  const id = await autoPropio(form);
  const km = Number(form.get("km"));
  const placas = String(form.get("placas") ?? "").trim().toUpperCase().slice(0, 12);
  await db().from("vehicles").update({ mileage_km: Number.isFinite(km) && km >= 0 ? Math.round(km) : null, plate: placas || null }).eq("id", id);
  revalidatePath(`/mi/autos/${id}`);
  volver(`/mi/autos/${id}`, { ok: "guardado" });
}

/** Cobro con tarjeta vía Stripe Checkout. El dinero queda en la cuenta de Tallerix (retenido) hasta que el cliente aprueba. */
export async function pagarConTarjeta(form: FormData) {
  const { u, c } = await miCita(form);
  const s = stripe();
  if (!s || (modoStripe() === "prueba" && !u.esAdmin)) volver(`/mi/citas/${c.id}`, { e: "pago_no_disponible" });
  if (c.status !== "pendiente_pago") volver(`/mi/citas/${c.id}`, { e: "invalid_state" });
  // El apartado cubre la ventana de Checkout (mínimo 30 minutos en Stripe)
  await db().from("bookings").update({ slot_hold_until: new Date(Date.now() + 32 * 60 * 1000).toISOString() }).eq("id", c.id).eq("status", "pendiente_pago");
  const credito = Number((await db().rpc("aplicar_credito", { p_booking: c.id })).data ?? 0);
  let url: string | null = null;
  try {
    const sesion = await s!.checkout.sessions.create({
      mode: "payment",
      locale: "es-419",
      customer_email: u.email ?? undefined,
      line_items: [{ quantity: 1, price_data: { currency: "mxn", unit_amount: Math.round((Number(c.price) - credito) * 100), product_data: { name: `${c.servicio} · ${c.taller}`, description: "Precio cerrado. Tallerix retiene el pago hasta que apruebes el servicio." } } }],
      payment_intent_data: { metadata: { booking: c.id }, transfer_group: c.id, statement_descriptor_suffix: "SERVICIO" },
      metadata: { booking: c.id },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${SITIO}/mi/citas/${c.id}/pago?s={CHECKOUT_SESSION_ID}`,
      cancel_url: `${SITIO}/mi/citas/${c.id}`,
    }, { idempotencyKey: `checkout-${c.id}-${Math.floor(Date.now() / 60000)}` });
    url = sesion.url;
  } catch (e) {
    console.error("stripe checkout", e instanceof Error ? e.message : e);
  }
  if (!url) volver(`/mi/citas/${c.id}`, { e: "pago_fallido" });
  redirect(url!);
}

/** Cobro del trabajo adicional aprobado (Stripe Checkout). */
export async function pagarExtraConTarjeta(form: FormData) {
  const { u, c } = await miCita(form);
  const s = stripe();
  if (!s || (modoStripe() === "prueba" && !u.esAdmin)) volver(`/mi/citas/${c.id}`, { e: "pago_no_disponible" });
  const { data: x } = await db().from("booking_extras").select("id, description, price, status").eq("id", String(form.get("extra"))).eq("booking_id", c.id).maybeSingle();
  if (!x || x.status !== "por_pagar") volver(`/mi/citas/${c.id}`, { e: "invalid_state" });
  let url: string | null = null;
  try {
    const sesion = await s!.checkout.sessions.create({
      mode: "payment", locale: "es-419", customer_email: u.email ?? undefined,
      line_items: [{ quantity: 1, price_data: { currency: "mxn", unit_amount: Math.round(Number(x!.price) * 100), product_data: { name: `Adicional: ${x!.description}`.slice(0, 120), description: `${c.servicio} · ${c.taller}` } } }],
      payment_intent_data: { metadata: { booking: c.id, extra: x!.id }, transfer_group: c.id },
      metadata: { booking: c.id, extra: x!.id },
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      success_url: `${SITIO}/mi/citas/${c.id}/pago?s={CHECKOUT_SESSION_ID}&extra=${x!.id}`,
      cancel_url: `${SITIO}/mi/citas/${c.id}`,
    }, { idempotencyKey: `checkout-extra-${x!.id}-${Math.floor(Date.now() / 60000)}` });
    url = sesion.url;
  } catch (e) {
    console.error("stripe checkout extra", e instanceof Error ? e.message : e);
  }
  if (!url) volver(`/mi/citas/${c.id}`, { e: "pago_fallido" });
  redirect(url!);
}

/** Agrega fotos o video a una disputa abierta (opcional, complementario). */
export async function agregarADisputa(form: FormData) {
  const { u, c } = await miCita(form);
  if (c.status !== "en_disputa") volver(`/mi/citas/${c.id}`, { e: "invalid_state" });
  const n = await guardarMedia({ cita: c.id, sujeto: "disputa", usuario: u.id, rol: "cliente", valor: form.get("medios") });
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, n ? { ok: "guardado" } : { e: "evidencia_requerida" });
}

/** Cambia la cita a otro horario del mismo taller (solo con más de 24 h). */
export async function reprogramarParticular(form: FormData) {
  const { u, c } = await miCita(form);
  const nueva = z.iso.datetime({ offset: true }).safeParse(form.get("inicio"));
  if (!nueva.success) volver(`/mi/citas/${c.id}/reprogramar`, { e: "datos_invalidos" });
  const { error } = await db().rpc("reprogramar_cita", { p_booking: c.id, p_actor: u.id, p_nueva: nueva.data });
  if (error) volver(`/mi/citas/${c.id}/reprogramar`, { e: codigoDeError(error.message) });
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, { ok: "reprogramada" });
}

/** El taller marcó "no llegó" y el cliente dice que sí llegó: lo revisa Tallerix (Contactos y reclamos). */
export async function reportarSiLlegue(form: FormData) {
  const { u, c } = await miCita(form);
  if (c.status !== "no_show") volver(`/mi/citas/${c.id}`, { e: "invalid_state" });
  const texto = String(form.get("detalle") ?? "").trim().slice(0, 1500);
  await db().from("contact_leads").insert({ name: u.nombre ?? u.email, email: u.email, kind: "otro", category: "no_show", source: `cita:${c.id}`,
    message: `El cliente dice que sí llegó a su cita ${c.work_order ?? c.id}. ${texto}`.trim() });
  volver(`/mi/citas/${c.id}`, { ok: "reporte_enviado" });
}

/** Link de pago para que pague otra persona: aparta el horario 2 h. */
export async function linkDePago(form: FormData) {
  const { c } = await miCita(form);
  if (c.status !== "pendiente_pago") volver(`/mi/citas/${c.id}`, { e: "invalid_state" });
  const { randomBytes } = await import("node:crypto");
  const token = randomBytes(18).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 24).padEnd(24, "x");
  const hasta = new Date(Math.min(Date.now() + 2 * 3600_000, new Date(c.scheduled_at).getTime() - 30 * 60_000)).toISOString();
  await db().from("bookings").update({ pay_token: token, slot_hold_until: hasta }).eq("id", c.id).eq("status", "pendiente_pago");
  revalidatePath(`/mi/citas/${c.id}`);
  volver(`/mi/citas/${c.id}`, { link: token });
}
