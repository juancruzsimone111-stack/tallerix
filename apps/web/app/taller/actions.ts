"use server";
import { motivoDe } from "@/components/transparencia";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { codigoDeError } from "@/components/app";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { avisarCliente, avisarGestores } from "@/lib/avisos";
import { guardarMedia } from "@/lib/media";
import { rutasDe } from "@/lib/archivos";

const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };

export async function checkin(form: FormData) {
  const { taller } = await requiereTaller();
  const codigo = String(form.get("codigo") ?? "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (codigo.length < 6) redirect("/taller?e=booking_not_found");
  const { data, error } = await db().rpc("taller_checkin", { p_workshop: taller.id, p_qr: codigo });
  if (error) redirect(`/taller?e=${codigoDeError(error.message)}`);
  revalidatePath("/taller");
  redirect(`/taller/citas/${(data as { id: string }).id}?ok=llegada`);
}

async function citaDelTaller(form: FormData) {
  const { u, taller } = await requiereTaller();
  const c = await cita(String(form.get("cita") ?? ""), { taller: taller.id });
  if (!c) redirect("/taller");
  return { u, taller, c };
}

export async function subirFotos(form: FormData) {
  const { u, taller, c } = await citaDelTaller(form);
  if (c.status !== "en_proceso") redirect(`/taller/citas/${c.id}?e=invalid_state`);
  const archivos = form.getAll("fotos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 6);
  if (!archivos.length || archivos.some((f) => !TIPOS[f.type] || f.size > 10 * 1024 * 1024)) redirect(`/taller/citas/${c.id}?e=foto_invalida`);

  for (const f of archivos) {
    const bytes = Buffer.from(await f.arrayBuffer());
    const ruta = `${taller.id}/${c.id}/${randomUUID()}.${TIPOS[f.type]}`;
    const { error } = await db().storage.from("evidencias").upload(ruta, bytes, { contentType: f.type });
    if (error) {
      console.error("subida", error.message);
      redirect(`/taller/citas/${c.id}?e=foto_invalida`);
    }
    await db().from("evidence").insert({
      booking_id: c.id, workshop_id: taller.id, kind: "despues", url: `evidencias/${ruta}`,
      sha256: createHash("sha256").update(bytes).digest("hex"), uploaded_by: u.id,
    });
  }
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}?ok=fotos`);
}

export async function terminar(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const { error } = await db().rpc("taller_terminar", { p_workshop: taller.id, p_booking: c.id });
  if (!error) await avisarCliente(c.id, "terminada");
  revalidatePath("/taller");
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=terminada"}`);
}

export async function cancelarTaller(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const motivo = motivoDe(form);
  if (!motivo) redirect(`/taller/citas/${c.id}?e=motivo_requerido`);
  const { error } = await db().rpc("taller_cancelar_cita", { p_workshop: taller.id, p_booking: c.id, p_reason: motivo });
  if (!error) await avisarCliente(c.id, "cancelada_taller");
  revalidatePath("/taller");
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=cancelada"}`);
}

export async function marcarTarea(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const { error } = await db().rpc("taller_tarea", { p_workshop: taller.id, p_item: String(form.get("tarea")), p_hecha: form.get("hecha") === "si" });
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}${error ? `?e=${codigoDeError(error.message)}` : ""}`);
}

/** El adicional sale de los servicios del taller (precio ya cargado) y lleva foto obligatoria de lo encontrado. */
export async function proponerExtra(form: FormData) {
  const { u, taller, c } = await citaDelTaller(form);
  const servicio = String(form.get("servicio_taller") ?? "");
  const { data: s } = await db().from("workshop_services").select("id, price, service_catalog(name)").eq("id", servicio).eq("workshop_id", taller.id).eq("active", true).maybeSingle();
  if (!s) redirect(`/taller/citas/${c.id}?e=extra_sin_servicio`);
  const fotos = rutasDe(form.get("medios"), u.id);
  if (!fotos.length) redirect(`/taller/citas/${c.id}?e=evidencia_requerida`);
  const nota = String(form.get("descripcion") ?? "").trim();
  const nombre = (s as unknown as { service_catalog: { name: string } | null }).service_catalog?.name ?? "Trabajo adicional";
  const desc = (nota ? `${nombre} — ${nota}` : nombre).slice(0, 300);
  const precio = Number(s.price);
  const { data: x, error } = await db().rpc("taller_proponer_extra", { p_workshop: taller.id, p_booking: c.id, p_desc: desc, p_precio: precio });
  if (!error) {
    const id = (x as { id?: string } | null)?.id ?? (await db().from("booking_extras").select("id").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle()).data?.id;
    if (id) await db().from("booking_extras").update({ evidence_url: `medios/${fotos[0]}` }).eq("id", id);
    await guardarMedia({ cita: c.id, sujeto: "adicional", sujetoId: id ?? null, usuario: u.id, rol: "taller", valor: form.get("medios") });
    await avisarCliente(c.id, "extra", { descripcion: desc, precio });
    if (c.company_id) await avisarGestores(c.company_id, c.id);
  }
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=extra"}`);
}

/** Paso 1 de la subida directa: URLs firmadas para subir cada foto a Storage sin pasar por el servidor (sin límite de 4 MB). */
export async function prepararFotos(citaId: string, tipos: string[]) {
  const { taller } = await requiereTaller();
  const c = await cita(citaId, { taller: taller.id });
  if (!c || c.status !== "en_proceso") return { error: "invalid_state" as const };
  const lista = tipos.slice(0, 6);
  if (!lista.length || lista.some((t) => !TIPOS[t])) return { error: "foto_invalida" as const };
  const urls = [];
  for (const t of lista) {
    const ruta = `${taller.id}/${c.id}/${randomUUID()}.${TIPOS[t]}`;
    const { data, error } = await db().storage.from("evidencias").createSignedUploadUrl(ruta);
    if (error || !data) return { error: "foto_invalida" as const };
    urls.push({ ruta, url: data.signedUrl });
  }
  return { urls };
}

/** Paso 2: registra las fotos ya subidas (se verifica que existan y se calcula su huella en el servidor). */
export async function registrarFotos(citaId: string, rutas: string[]) {
  const { u, taller } = await requiereTaller();
  const c = await cita(citaId, { taller: taller.id });
  if (!c || c.status !== "en_proceso") return { error: "invalid_state" as const };
  let n = 0;
  for (const ruta of rutas.slice(0, 6)) {
    if (!ruta.startsWith(`${taller.id}/${c.id}/`)) continue;
    const { data } = await db().storage.from("evidencias").download(ruta);
    if (!data) continue;
    const bytes = Buffer.from(await data.arrayBuffer());
    await db().from("evidence").insert({
      booking_id: c.id, workshop_id: taller.id, kind: "despues", url: `evidencias/${ruta}`,
      sha256: createHash("sha256").update(bytes).digest("hex"), uploaded_by: u.id,
    });
    n++;
  }
  revalidatePath(`/taller/citas/${c.id}`);
  return n ? { n } : { error: "foto_invalida" as const };
}

export async function responderDisputa(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const { u } = await requiereTaller();
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (respuesta.length < 10) redirect(`/taller/citas/${c.id}?e=respuesta_corta`);
  const { error } = await db().rpc("taller_responder_disputa", { p_workshop: taller.id, p_booking: c.id, p_respuesta: respuesta.slice(0, 2000) });
  if (!error) await guardarMedia({ cita: c.id, sujeto: "respuesta_taller", usuario: u.id, rol: "taller", valor: form.get("medios") });
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=respuesta"}`);
}

/** Video y comentario del trabajo terminado (además de las fotos). */
export async function guardarReporteTaller(form: FormData) {
  const { u, c } = await citaDelTaller(form);
  const n = await guardarMedia({ cita: c.id, sujeto: "reporte", usuario: u.id, rol: "taller", valor: form.get("medios") });
  const nota = String(form.get("nota") ?? "").trim().slice(0, 1000);
  if (nota) await db().from("bookings").update({ workshop_notes: nota }).eq("id", c.id);
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}?${n || nota ? "ok=fotos" : "e=evidencia_requerida"}`);
}

/** El cliente no llegó: desde 30 min después de la hora. Se cobra 10% (5% para el taller) y se devuelve el resto. */
export async function noLlego(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || null;
  const { error } = await db().rpc("taller_no_llego", { p_workshop: taller.id, p_booking: c.id, p_nota: nota });
  if (!error) { const { reembolsarCita } = await import("@/lib/reembolsos"); await reembolsarCita(c.id); }
  revalidatePath("/taller");
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=no_llego"}`);
}
