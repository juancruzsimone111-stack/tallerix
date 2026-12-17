"use server";

import { rfcValido } from "@/lib/rfc";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";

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
  if (d.data.precio < Number(cat.price_min) || d.data.precio > Number(cat.price_max)) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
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
  if (d.data.precio < Number(cat.price_min) || d.data.precio > Number(cat.price_max)) volver("/portal/servicios", { e: "precio_fuera_de_rango" });
  const { error } = await db().from("workshop_services").insert({ workshop_id: taller.id, catalog_id: d.data.catalogo, price: d.data.precio, duration_min: cat.base_duration_min, active: true });
  if (error) volver("/portal/servicios", { e: "ya_ofrecido" });
  revalidatePath("/portal/servicios");
  volver("/portal/servicios", { ok: "servicio_agregado" });
}

/** Horario semanal: un registro por día abierto. Días sin marcar quedan cerrados. */
export async function guardarHorarios(form: FormData) {
  const { taller } = await requiereTaller();
  const filas: { workshop_id: string; weekday: number; opens: string; closes: string; parallel_slots: number; buffer_min: number }[] = [];
  for (let dia = 0; dia < 7; dia++) {
    if (form.get(`abierto_${dia}`) !== "on") continue;
    const abre = String(form.get(`abre_${dia}`) ?? ""), cierra = String(form.get(`cierra_${dia}`) ?? "");
    const lugares = Number(form.get(`lugares_${dia}`) ?? 1);
    if (!/^\d{2}:\d{2}$/.test(abre) || !/^\d{2}:\d{2}$/.test(cierra) || abre >= cierra || lugares < 1 || lugares > 20) volver("/portal/horarios", { e: "horario_invalido" });
    filas.push({ workshop_id: taller.id, weekday: dia, opens: abre, closes: cierra, parallel_slots: lugares, buffer_min: 0 });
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
