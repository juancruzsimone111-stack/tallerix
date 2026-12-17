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
  await db().from("profiles").update({ full_name: nombre, theme: tema }).eq("id", u.id);
  (await cookies()).set("tema", tema, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  redirect("/perfil?ok=1");
}
