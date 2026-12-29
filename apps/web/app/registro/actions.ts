"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { enviarCorreo, escapar, plantilla } from "@/lib/correo";
import { rutasDe } from "@/lib/archivos";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

// Teléfono: se aceptan espacios, guiones, +52 o 044; se guardan los últimos 10 dígitos.
const telefono = z.string().trim().transform((t) => t.replace(/\D/g, "").replace(/^(52|044|045|1)(?=\d{10}$)/, "")).pipe(z.string().regex(/^\d{10}$/));
// RFC abierto (decisión 17-dic): se guarda lo que escriban; se valida contra el SAT cuando se conecte el proveedor.
const rfc = z.string().trim().toUpperCase().regex(/^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/);

/** Vuelve al formulario sin perder lo escrito y diciendo qué campo revisar. */
function volver(ruta: string, form: FormData, campo: string): never {
  const q = new URLSearchParams({ e: `campo_${campo}` });
  for (const k of ["nombre", "taller", "razon", "direccion", "rfc", "telefono", "flota", "cp", "regimen"]) {
    const v = form.get(k);
    if (typeof v === "string" && v) q.set(`v_${k}`, v.slice(0, 200));
  }
  redirect(`${ruta}?${q}`);
}
const primerCampo = (e: z.ZodError) => String(e.issues[0]?.path[0] ?? "datos");

function avisarEquipo(asunto: string, filas: [string, string | undefined][]) {
  const html = filas.filter(([, v]) => v).map(([k, v]) => `<p style="margin:4px 0"><span style="color:#6B7280">${k}:</span> <b>${escapar(v!)}</b></p>`).join("");
  return enviarCorreo({ para: (process.env.CONTACTO_DESTINO ?? "hola@tallerix.mx").split(",").map((x) => x.trim()), asunto, html: plantilla(asunto, html) });
}

export async function registrarEmpresa(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({
    nombre: z.string().trim().min(2).max(120), razon: z.string().trim().min(2).max(160), rfc, telefono,
    flota: z.string().trim().max(30).optional(), cp: z.string().trim().regex(/^\d{5}$/).optional().or(z.literal("")), regimen: z.string().trim().max(80).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/registro/empresa", form, primerCampo(d.error));
  const csf = rutasDe(form.get("csf"), u.id);
  await db().from("profiles").update({ full_name: d.data.nombre, terms_accepted_at: new Date().toISOString() }).eq("id", u.id);
  const { data: empresa, error } = await db().rpc("registrar_empresa", {
    p_profile: u.id, p_razon: d.data.razon, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_flota: d.data.flota ?? null,
    p_regimen: d.data.regimen || null, p_cp: d.data.cp || null,
  });
  if (error) { console.error("registrar_empresa", error.message); redirect(`/registro/empresa?e=${codigoDeError(error.message)}`); }
  const adjuntos = rutasDe(form.get("adjuntos"), u.id);
  await db().from("companies").update({ csf_path: csf[0] ? `documentos/${csf[0]}` : null, business_rules: { adjuntos: adjuntos.map((r) => `documentos/${r}`) } }).eq("id", empresa as string);
  await avisarEquipo("Nueva empresa registrada", [["Empresa", d.data.razon], ["RFC", d.data.rfc], ["Flota", d.data.flota], ["Contacto", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono]]);
  redirect("/flota?bienvenida=1");
}

export async function registrarTaller(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({
    nombre: z.string().trim().min(2).max(120), taller: z.string().trim().min(2).max(120), razon: z.string().trim().max(160).optional(),
    direccion: z.string().trim().min(5).max(300), rfc, telefono,
    lat: z.coerce.number().min(14).max(33), lng: z.coerce.number().min(-118).max(-86),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/registro/taller", form, primerCampo(d.error));
  const csf = rutasDe(form.get("csf"), u.id);
  const ext = rutasDe(form.get("fotos_exterior"), u.id);
  const int = rutasDe(form.get("fotos_interior"), u.id);
  if (!csf.length) volver("/registro/taller", form, "csf");
  if (!ext.length) volver("/registro/taller", form, "fotos_exterior");
  if (!int.length) volver("/registro/taller", form, "fotos_interior");
  await db().from("profiles").update({ full_name: d.data.nombre, terms_accepted_at: new Date().toISOString() }).eq("id", u.id);
  const { data: taller, error } = await db().rpc("registrar_taller", {
    p_profile: u.id, p_nombre: d.data.taller, p_razon: d.data.razon || null, p_direccion: d.data.direccion,
    p_lat: d.data.lat, p_lng: d.data.lng, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_contacto: d.data.nombre,
  });
  if (error) { console.error("registrar_taller", error.message); redirect(`/registro/taller?e=${codigoDeError(error.message)}`); }
  const id = taller as string;
  const equipo = rutasDe(form.get("fotos_equipo"), u.id);
  const fotos = [...ext.map((p) => ({ kind: "exterior", p })), ...int.map((p) => ({ kind: "interior", p })), ...equipo.map((p) => ({ kind: "equipo", p }))];
  await db().from("workshop_photos").insert(fotos.map((f) => ({ workshop_id: id, kind: f.kind, path: `medios/${f.p}` })));
  await db().from("workshops").update({ csf_path: `documentos/${csf[0]}` }).eq("id", id);
  // Horario y bahías que eligió en el alta (si no, queda el de lunes a sábado de 9 a 18 con 1 bahía)
  const abre = String(form.get("abre") ?? ""), cierra = String(form.get("cierra") ?? "");
  const bahias = Math.min(20, Math.max(1, Number(form.get("bahias") ?? 1) || 1));
  const dias = form.getAll("dias").map(Number).filter((n) => n >= 0 && n <= 6);
  if (/^\d\d:\d\d$/.test(abre) && /^\d\d:\d\d$/.test(cierra) && abre < cierra && dias.length) {
    await db().from("schedules").delete().eq("workshop_id", id);
    await db().from("schedules").insert(dias.map((weekday) => ({ workshop_id: id, weekday, opens: abre, closes: cierra, parallel_slots: bahias })));
  }
  await avisarEquipo("Nuevo taller por aprobar", [["Taller", d.data.taller], ["Dirección", d.data.direccion], ["RFC", d.data.rfc], ["Responsable", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono], ["Fotos", String(fotos.length)]]);
  redirect("/portal?bienvenida=1");
}

/** Conductor: se une a su flota con el código de invitación (vence en 24 h). */
export async function canjearCodigo(form: FormData) {
  const u = await requiereUsuario();
  const codigo = String(form.get("codigo") ?? "").trim();
  if (codigo.length < 6) redirect("/registro?e=codigo_invalido");
  await db().from("profiles").update({ terms_accepted_at: new Date().toISOString() }).eq("id", u.id).is("terms_accepted_at", null);
  const { error } = await db().rpc("canjear_invitacion", { p_profile: u.id, p_token: codigo });
  if (error) redirect(`/registro?e=${codigoDeError(error.message)}`);
  redirect("/flota?bienvenida=1");
}
