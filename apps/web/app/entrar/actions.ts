"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authClient } from "@/lib/supabase-server";

const COOKIE = "tlx_correo";

/**
 * Manda un enlace de acceso al correo. El correo se guarda en una cookie (nunca en la URL) solo para mostrarlo en pantalla.
 * Cuando haya dominio y SMTP propio, el mismo correo llevará también un código de 6 dígitos.
 */
export async function enviarEnlace(form: FormData) {
  const correo = z.email().safeParse(String(form.get("correo") ?? "").trim().toLowerCase());
  if (!correo.success) redirect("/entrar?e=correo_invalido");
  const h = await headers();
  const origen = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const { error } = await (await authClient()).auth.signInWithOtp({
    email: correo.data,
    options: { shouldCreateUser: true, emailRedirectTo: `${origen}/auth/confirmar` },
  });
  // Si ya se mandó un enlace hace menos de un minuto, ese sigue sirviendo: no es un error para el usuario.
  // Ojo: el límite por hora del servicio de correo usa el mismo código, así que se distingue por el mensaje.
  const yaEnviado = error?.code === "over_email_send_rate_limit" && /after \d+ seconds/i.test(error.message);
  if (error && /rate limit exceeded/i.test(error.message)) redirect("/entrar?e=limite_correos");
  if (error && !yaEnviado) {
    console.error("otp", error.status, error.code);
    redirect("/entrar?e=envio_fallido");
  }
  (await cookies()).set(COOKIE, correo.data, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/entrar" });
  redirect("/entrar?paso=enviado");
}

export async function otroCorreo() {
  (await cookies()).delete({ name: COOKIE, path: "/entrar" });
  redirect("/entrar");
}
