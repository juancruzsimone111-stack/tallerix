"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requiereUsuario } from "@/lib/sesion";

/** Abre un aviso: lo marca leído y lleva a su pantalla. */
export async function abrirAviso(form: FormData) {
  const u = await requiereUsuario();
  const id = Number(form.get("id"));
  const { data } = await db().from("avisos").update({ leido_at: new Date().toISOString() }).eq("id", id).eq("profile_id", u.id).select("link").maybeSingle();
  redirect(data?.link || "/avisos");
}

export async function marcarTodosLeidos() {
  const u = await requiereUsuario();
  await db().from("avisos").update({ leido_at: new Date().toISOString() }).eq("profile_id", u.id).is("leido_at", null);
  revalidatePath("/avisos");
  redirect("/avisos");
}
