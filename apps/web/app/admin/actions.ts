"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";

function volver(ruta: string, q: Record<string, string>): never {
  redirect(`${ruta}?${new URLSearchParams(q)}`);
}

/** Acredita o rechaza una recarga SPEI (después de verla en el banco). */
export async function resolverRecarga(form: FormData) {
  const u = await requiereAdminTallerix();
  const aprobar = form.get("decision") === "acreditar";
  const nota = String(form.get("nota") ?? "").trim().slice(0, 300) || null;
  if (!aprobar && !nota) volver("/admin/recargas", { e: "nota_requerida" });
  const { error } = await db().rpc("resolver_recarga", { p_topup: String(form.get("id")), p_admin: u.id, p_aprobar: aprobar, p_note: nota });
  revalidatePath("/admin");
  volver("/admin/recargas", error ? { e: codigoDeError(error.message) } : { ok: aprobar ? "acreditada" : "rechazada" });
}

export async function resolverDisputa(form: FormData) {
  const u = await requiereAdminTallerix();
  const decision = String(form.get("decision"));
  const reembolso = Number(form.get("reembolso") ?? 0) || 0;
  const nota = String(form.get("nota") ?? "").trim().slice(0, 1000);
  if (nota.length < 5) volver("/admin/disputas", { e: "nota_requerida" });
  const { error } = await db().rpc("resolver_disputa", { p_booking: String(form.get("cita")), p_admin: u.id, p_decision: decision, p_refund: reembolso, p_note: nota });
  revalidatePath("/admin");
  volver("/admin/disputas", error ? { e: codigoDeError(error.message) } : { ok: "resuelta" });
}

export async function cambiarTaller(form: FormData) {
  await requiereAdminTallerix();
  const estado = String(form.get("estado"));
  const nivel = String(form.get("nivel"));
  if (!["pendiente", "activo", "suspendido"].includes(estado) || !["estandar", "premium", "elite"].includes(nivel)) volver("/admin/talleres", { e: "datos_invalidos" });
  await db().from("workshops").update({ status: estado, tier: nivel }).eq("id", String(form.get("id")));
  revalidatePath("/admin/talleres");
  volver("/admin/talleres", { ok: "guardado" });
}
