"use server";

import { rfcValido } from "@/lib/rfc";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { enviarCorreo, escapar, plantilla } from "@/lib/correo";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

const telefono = z.string().trim().transform((t) => t.replace(/\D/g, "")).pipe(z.string().regex(/^\d{10}$/));
const rfc = z.string().trim().toUpperCase().refine((r) => r === "" || rfcValido(r));

function avisarEquipo(asunto: string, filas: [string, string | undefined][]) {
  const html = filas.filter(([, v]) => v).map(([k, v]) => `<p style="margin:4px 0"><span style="color:#6B7280">${k}:</span> <b>${escapar(v!)}</b></p>`).join("");
  return enviarCorreo({ para: (process.env.CONTACTO_DESTINO ?? "hola@tallerix.mx").split(",").map((x) => x.trim()), asunto, html: plantilla(asunto, html) });
}

export async function registrarEmpresa(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({
    nombre: z.string().trim().min(2).max(120), razon: z.string().trim().min(3).max(160), rfc, telefono,
    flota: z.string().trim().max(30).optional(),
  }).safeParse(Object.fromEntries(form));
  if (!d.success) redirect("/registro/empresa?e=registro_invalido");
  await db().from("profiles").update({ full_name: d.data.nombre }).eq("id", u.id);
  const { error } = await db().rpc("registrar_empresa", { p_profile: u.id, p_razon: d.data.razon, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_flota: d.data.flota ?? null });
  if (error) redirect(`/registro/empresa?e=${codigoDeError(error.message)}`);
  await avisarEquipo("Nueva empresa registrada", [["Empresa", d.data.razon], ["RFC", d.data.rfc], ["Flota", d.data.flota], ["Contacto", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono]]);
  redirect("/flota?bienvenida=1");
}

export async function registrarTaller(form: FormData) {
  const u = await requiereUsuario();
  const d = z.object({
    nombre: z.string().trim().min(2).max(120), taller: z.string().trim().min(3).max(120), direccion: z.string().trim().min(10).max(300), rfc, telefono,
  }).safeParse(Object.fromEntries(form));
  if (!d.success) redirect("/registro/taller?e=registro_invalido");
  // Servicios marcados con su precio: campos "s_<catalogo>" (casilla) y "p_<catalogo>" (precio)
  const servicios = [...form.keys()].filter((k) => k.startsWith("s_")).map((k) => {
    const id = k.slice(2);
    return { catalogo: id, precio: Number(form.get(`p_${id}`)) };
  }).filter((s) => /^[0-9a-f-]{36}$/.test(s.catalogo) && s.precio > 0);
  if (!servicios.length) redirect("/registro/taller?e=sin_servicios");
  await db().from("profiles").update({ full_name: d.data.nombre }).eq("id", u.id);
  const { error } = await db().rpc("registrar_taller", { p_profile: u.id, p_nombre: d.data.taller, p_direccion: d.data.direccion, p_rfc: d.data.rfc, p_telefono: d.data.telefono, p_servicios: servicios });
  if (error) redirect(`/registro/taller?e=${codigoDeError(error.message)}`);
  await avisarEquipo("Nuevo taller por aprobar", [["Taller", d.data.taller], ["Dirección", d.data.direccion], ["RFC", d.data.rfc], ["Responsable", d.data.nombre], ["Correo", u.email], ["Teléfono", d.data.telefono], ["Servicios", String(servicios.length)]]);
  redirect("/portal?bienvenida=1");
}
