"use server";
import { motivoDe } from "@/components/transparencia";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { codigoDeError } from "@/components/app";
import { cita } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { avisarCliente, avisarGestores } from "@/lib/avisos";
import { guardarMedia } from "@/lib/media";
import { rutasDe } from "@/lib/archivos";

const uuid = z.uuid();
const ETIQ = ["puntual", "prolijo", "rapido", "amable", "buen_precio", "explico_bien"];
const etiquetas = (f: FormData) => f.getAll("tags").map(String).filter((t) => ETIQ.includes(t));


export async function agendar(form: FormData) {
  const { u, empresa } = await requiereEmpresa();
  const datos = z
    .object({ vehiculo: uuid, servicio: uuid, inicio: z.iso.datetime({ offset: true }) })
    .safeParse({ vehiculo: form.get("vehiculo"), servicio: form.get("servicio"), inicio: form.get("inicio") });
  if (!datos.success) redirect("/empresa/agendar?e=datos_invalidos");
  const visibles = await vehiculosVisibles(empresa, u.id);
  if (visibles && !visibles.includes(datos.data.vehiculo)) redirect("/empresa/agendar?e=sin_permiso");
  const { data, error } = await db().rpc("api_crear_cita", {
    p_company: empresa.id, p_vehicle: datos.data.vehiculo, p_workshop_service: datos.data.servicio,
    p_scheduled_at: datos.data.inicio, p_requested_by: u.id,
  });
  if (error) {
    const q = new URLSearchParams({ vehiculo: datos.data.vehiculo, servicio: datos.data.servicio, e: codigoDeError(error.message) });
    redirect(`/empresa/agendar?${q}`);
  }
  const nueva = data as { id: string; status?: string };
  if (nueva.status === "confirmada") await avisarCliente(nueva.id, "confirmada");
  else await avisarGestores(empresa.id, nueva.id);
  revalidatePath("/empresa");
  redirect(`/empresa/citas/${nueva.id}?ok=${nueva.status === "confirmada" ? "agendada" : "por_aprobar"}`);
}

async function citaPropia(form: FormData, soloAdmin = true) {
  const { u, empresa } = await requiereEmpresa();
  const id = String(form.get("cita") ?? "");
  const c = await cita(id, { empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) });
  if (!c) redirect("/empresa/citas");
  // Mover dinero (cancelar, aprobar, disputar) es solo para administradores de la empresa
  if (soloAdmin && empresa.rol !== "admin") redirect(`/empresa/citas/${c.id}?e=sin_permiso`);
  return { u, empresa, c };
}

export async function cancelar(form: FormData) {
  const { empresa, c } = await citaPropia(form);
  const motivo = motivoDe(form);
  if (!motivo) redirect(`/empresa/citas/${c.id}?e=motivo_requerido`);
  const { error } = await db().rpc("api_cancelar_cita", { p_company: empresa.id, p_booking: c.id, p_reason: motivo });
  revalidatePath("/empresa");
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=cancelada"}`);
}

export async function aprobar(form: FormData) {
  const { u, c } = await citaPropia(form);
  const { error } = await db().rpc("api_aprobar_cita", { p_booking: c.id, p_actor: `empresa:${u.id}` });
  revalidatePath("/empresa");
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=aprobada"}`);
}

export async function disputar(form: FormData) {
  const { u, empresa, c } = await citaPropia(form);
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 10) redirect(`/empresa/citas/${c.id}?e=respuesta_corta`);
  if (!rutasDe(form.get("medios"), u.id).length) redirect(`/empresa/citas/${c.id}?e=evidencia_requerida`);
  const { error } = await db().rpc("api_abrir_disputa", { p_company: empresa.id, p_booking: c.id, p_reason: motivo.slice(0, 2000), p_opened_by: u.id });
  if (!error) await guardarMedia({ cita: c.id, sujeto: "disputa", usuario: u.id, rol: "empresa", valor: form.get("medios") });
  revalidatePath("/empresa");
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=disputa"}`);
}

export async function agregarVehiculo(form: FormData) {
  const { empresa } = await requiereEmpresa();
  if (empresa.rol !== "admin") redirect("/empresa/vehiculos?e=sin_permiso");
  const anioActual = new Date().getFullYear() + 1;
  const v = z
    .object({
      unidad: z.string().trim().max(20).optional(),
      marca: z.string().trim().min(2).max(40),
      modelo: z.string().trim().min(1).max(40),
      anio: z.coerce.number().int().min(1980).max(anioActual),
      placas: z.string().trim().toUpperCase().max(12).optional(),
      vin: z.string().trim().toUpperCase().regex(/^([A-HJ-NPR-Z0-9]{17})?$/).optional(),
      km: z.coerce.number().int().min(0).max(3_000_000).optional().or(z.literal("")),
    })
    .safeParse(Object.fromEntries(form));
  if (!v.success) redirect("/empresa/vehiculos?e=datos_invalidos");
  await db().from("vehicles").insert({
    company_id: empresa.id, fleet_code: v.data.unidad || null, brand: v.data.marca, model: v.data.modelo,
    year: v.data.anio, plate: v.data.placas || null, vin: v.data.vin || null, mileage_km: v.data.km === "" || v.data.km === undefined ? null : v.data.km,
  });
  revalidatePath("/empresa/vehiculos");
  redirect("/empresa/vehiculos?ok=1");
}

export async function calificar(form: FormData) {
  const { u, empresa, c } = await citaPropia(form, false);
  const estrellas = Number(form.get("estrellas"));
  const comentario = String(form.get("comentario") ?? "").trim().slice(0, 1000);
  if (!(estrellas >= 1 && estrellas <= 5)) redirect(`/empresa/citas/${c.id}?e=datos_invalidos`);
  const fotosR = rutasDe(form.get("medios"), u.id);
  const evidencia = fotosR.length ? `medios/${fotosR[0]}` : null;
  if (estrellas <= 2 && !evidencia) redirect(`/empresa/citas/${c.id}?e=resena_requiere_foto`);
  // Solo se manda la foto si existe: así funciona con la versión vieja y la nueva de la función
  const args: Record<string, unknown> = { p_company: empresa.id, p_booking: c.id, p_author: u.id, p_rating: estrellas, p_comment: comentario };
  if (evidencia) args.p_evidence_url = evidencia;
  const { error } = await db().rpc("calificar_cita", args);
  if (!error && etiquetas(form).length) await db().from("reviews").update({ tags: etiquetas(form) }).eq("booking_id", c.id);
  if (!error) await guardarMedia({ cita: c.id, sujeto: "resena", usuario: u.id, rol: "empresa", valor: form.get("medios") });
  revalidatePath(`/empresa/citas/${c.id}`);
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=calificada"}`);
}

export async function reclamarGarantia(form: FormData) {
  const { u, empresa, c } = await citaPropia(form, false);
  const motivo = String(form.get("motivo") ?? "").trim();
  if (motivo.length < 10) redirect(`/empresa/citas/${c.id}?e=respuesta_corta`);
  if (!rutasDe(form.get("medios"), u.id).length) redirect(`/empresa/citas/${c.id}?e=evidencia_requerida`);
  const { error } = await db().rpc("reclamar_garantia", { p_company: empresa.id, p_booking: c.id, p_reason: motivo.slice(0, 1000) });
  if (!error) await guardarMedia({ cita: c.id, sujeto: "garantia", usuario: u.id, rol: "empresa", valor: form.get("medios") });
  revalidatePath(`/empresa/citas/${c.id}`);
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : "ok=garantia"}`);
}

export async function resolverExtra(form: FormData) {
  const { u, c } = await citaPropia(form);
  const aprobar = form.get("aprobar") === "si";
  const { data, error } = await db().rpc("resolver_extra", { p_extra: String(form.get("extra")), p_aprobar: aprobar, p_actor: `empresa:${u.id}` });
  revalidatePath(`/empresa/citas/${c.id}`);
  const estado = (data as { status?: string } | null)?.status;
  redirect(`/empresa/citas/${c.id}?${error ? `e=${codigoDeError(error.message)}` : `ok=extra_${estado === "aprobado" ? "aprobado" : "rechazado"}`}`);
}

export async function agregarADisputaEmpresa(form: FormData) {
  const { u, c } = await citaPropia(form, false);
  if (c.status !== "en_disputa") redirect(`/empresa/citas/${c.id}?e=invalid_state`);
  const n = await guardarMedia({ cita: c.id, sujeto: "disputa", usuario: u.id, rol: "empresa", valor: form.get("medios") });
  revalidatePath(`/empresa/citas/${c.id}`);
  redirect(`/empresa/citas/${c.id}?${n ? "ok=guardado" : "e=evidencia_requerida"}`);
}

/** Reprogramar: conductor o gestor, con más de 24 h. */
export async function reprogramarEmpresa(form: FormData) {
  const { u, c } = await citaPropia(form, false);
  const nueva = z.iso.datetime({ offset: true }).safeParse(form.get("inicio"));
  if (!nueva.success) redirect(`/empresa/citas/${c.id}/reprogramar?e=datos_invalidos`);
  const { error } = await db().rpc("reprogramar_cita", { p_booking: c.id, p_actor: u.id, p_nueva: nueva.data });
  if (error) redirect(`/empresa/citas/${c.id}/reprogramar?e=${codigoDeError(error.message)}`);
  revalidatePath(`/empresa/citas/${c.id}`);
  redirect(`/empresa/citas/${c.id}?ok=reprogramada`);
}
