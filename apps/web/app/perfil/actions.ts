"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

export async function guardarPerfil(form: FormData) {
  const u = await requiereUsuario();
  const nombre = String(form.get("nombre") ?? "").trim().slice(0, 120) || null;
  const tema = String(form.get("tema") ?? "auto");
  if (!["auto", "claro", "oscuro"].includes(tema)) redirect("/perfil?e=datos_invalidos");
  const tel = String(form.get("telefono") ?? "").replace(/\D/g, "").slice(-10);
  if (tel && tel.length !== 10) redirect("/perfil?e=campo_telefono");
  await db().from("profiles").update({
    full_name: nombre, theme: tema, phone: tel || null,
    notify_email: form.get("aviso_correo") === "on", notify_whatsapp: form.get("aviso_whatsapp") === "on",
    // Marcar WhatsApp es el consentimiento explícito que pide Meta para mandar plantillas
    whatsapp_opt_in: form.get("aviso_whatsapp") === "on" && Boolean(tel),
    notify_cc: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(form.get("copia") ?? "").trim()) ? String(form.get("copia")).trim().toLowerCase().slice(0, 120) : null,
  }).eq("id", u.id);
  (await cookies()).set("tema", tema, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect("/perfil?ok=1");
}

/** Borra la cuenta: marca el perfil, quita datos de contacto y cierra la sesión. Los registros de citas y pagos quedan bloqueados por ley fiscal. */
export async function borrarCuenta(form: FormData) {
  const u = await requiereUsuario();
  if (String(form.get("confirmar") ?? "").trim().toUpperCase() !== "BORRAR") redirect("/perfil?e=confirmar_borrado");
  const { count } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("customer_profile_id", u.id)
    .in("status", ["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "en_disputa"]);
  if (count) redirect("/perfil?e=cuenta_con_citas");
  await db().from("profiles").update({ deleted_at: new Date().toISOString(), full_name: null, phone: null, notify_email: false, notify_whatsapp: false }).eq("id", u.id);
  await db().from("vehicles").update({ archived_at: new Date().toISOString() }).eq("owner_profile_id", u.id).is("company_id", null);
  await db().from("company_members").update({ active: false, removed_at: new Date().toISOString() }).eq("profile_id", u.id);
  await db().auth.admin.deleteUser(u.id, true);
  const c = await cookies();
  for (const k of c.getAll()) if (k.name.startsWith("sb-") || k.name.startsWith("tlx_")) c.delete(k.name);
  redirect("/?cuenta=borrada");
}
