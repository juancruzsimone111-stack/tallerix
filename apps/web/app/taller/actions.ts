"use server";
import { motivoDe } from "@/components/transparencia";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { codigoDeError } from "@/components/app";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { avisarCliente } from "@/lib/avisos";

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

export async function proponerExtra(form: FormData) {
  const { taller, c } = await citaDelTaller(form);
  const desc = String(form.get("descripcion") ?? "").trim();
  const precio = Number(String(form.get("precio") ?? "").replace(/[^\d.]/g, ""));
  const { error } = await db().rpc("taller_proponer_extra", { p_workshop: taller.id, p_booking: c.id, p_desc: desc.slice(0, 300), p_precio: precio });
  if (!error) await avisarCliente(c.id, "extra", { descripcion: desc, precio });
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
  const respuesta = String(form.get("respuesta") ?? "").trim();
  if (respuesta.length < 10) redirect(`/taller/citas/${c.id}?e=respuesta_corta`);
  const { error } = await db().rpc("taller_responder_disputa", { p_workshop: taller.id, p_booking: c.id, p_respuesta: respuesta.slice(0, 2000) });
  revalidatePath(`/taller/citas/${c.id}`);
  redirect(`/taller/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=respuesta"}`);
}
