"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { codigoDeError } from "@/components/app";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

/** El cliente (particular o empresa) acepta o rechaza el horario que propuso el taller. */
export async function responderPropuesta(form: FormData) {
  const u = await requiereUsuario();
  const cita = String(form.get("cita"));
  const ruta = String(form.get("volver") ?? "").startsWith("/empresa") ? `/empresa/citas/${cita}` : `/mi/citas/${cita}`;
  const { error } = await db().rpc("responder_propuesta", { p_booking: cita, p_actor: u.id, p_acepta: form.get("acepta") === "si" });
  revalidatePath(ruta);
  redirect(`${ruta}?${error ? `e=${codigoDeError(error.message)}` : `ok=${form.get("acepta") === "si" ? "reprogramada" : "propuesta_rechazada"}`}`);
}
