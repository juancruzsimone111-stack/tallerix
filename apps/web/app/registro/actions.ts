"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { enviarCorreo, escapar, plantilla } from "@/lib/correo";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

// Teléfono: se aceptan espacios, guiones, +52 o 044; se guardan los últimos 10 dígitos.
const telefono = z.string().trim().transform((t) => t.replace(/\D/g, "").replace(/^(52|044|045|1)(?=\d{10}$)/, "")).pipe(z.string().regex(/^\d{10}$/));
// RFC abierto (decisión 17-dic): se guarda lo que escriban; se valida contra el SAT cuando se conecte el proveedor.
const rfc = z.string().trim().toUpperCase().max(20).optional().default("");

/** Vuelve al formulario sin perder lo escrito y diciendo qué campo revisar. */
function volver(ruta: string, form: FormData, campo: string): never {
  const q = new URLSearchParams({ e: `campo_${campo}` });
  for (const k of ["nombre", "taller", "razon", "direccion", "rfc", "telefono", "flota"]) {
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
    flota: z.string().trim().max(30).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/registro/empresa", form, primerCampo(d.error));
  await db().from("profiles").update({ full_name: d.data.nombre }).eq("id", u.id);
  const { error } = await db().rpc("registrar_empresa", { p_profile: u.id, p_razon: d.data.razon, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_flota: d.data.flota ?? null });
  if (error) { console.error("registrar_empresa", error.message); redirect(`/registro/empresa?e=${codigoDeError(error.message)}`); }
  await avisarEquipo("Nueva empresa registrada", [["Empresa", d.data.razon], ["RFC", d.data.rfc], ["Flota", d.data.flota], ["Contacto", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono]]);
  redirect("/flota?bienvenida=1");
}

export async function registrarTaller(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({
    nombre: z.string().trim().min(2).max(120), taller: z.string().trim().min(2).max(120), direccion: z.string().trim().min(5).max(300), rfc, telefono,
  }).safeParse(Object.fromEntries(form));
  if (!d.success) volver("/registro/taller", form, primerCampo(d.error));
  // Servicios marcados con su precio: campos "s_<catalogo>" (casilla) y "p_<catalogo>" (precio)
  const servicios = [...form.keys()].filter((k) => k.startsWith("s_")).map((k) => {
    const id = k.slice(2);
    return { catalogo: id, precio: Number(form.get(`p_${id}`)) };
  }).filter((s) => /^[0-9a-f-]{36}$/.test(s.catalogo) && s.precio > 0);
  const sinPrecio = [...form.keys()].filter((k) => k.startsWith("s_")).some((k) => !(Number(form.get(`p_${k.slice(2)}`)) > 0));
  if (sinPrecio) volver("/registro/taller", form, "servicio_sin_precio");
  if (!servicios.length) volver("/registro/taller", form, "servicios");
  await db().from("profiles").update({ full_name: d.data.nombre }).eq("id", u.id);
  const { error } = await db().rpc("registrar_taller", { p_profile: u.id, p_nombre: d.data.taller, p_direccion: d.data.direccion, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_servicios: servicios });
  if (error) { console.error("registrar_taller", error.message); redirect(`/registro/taller?e=${codigoDeError(error.message)}`); }
  await avisarEquipo("Nuevo taller por aprobar", [["Taller", d.data.taller], ["Dirección", d.data.direccion], ["RFC", d.data.rfc], ["Responsable", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono], ["Servicios", String(servicios.length)]]);
  redirect("/portal?bienvenida=1");
}
