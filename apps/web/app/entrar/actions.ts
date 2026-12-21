"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { authClient } from "@/lib/supabase-server";
import { db } from "@/lib/db";

const COOKIE = "tlx_correo";
const DESTINO = "tlx_destino";
/** Solo rutas internas (evita redirecciones a otros sitios). */
const destinoSeguro = (d?: string | null) => (d && d.startsWith("/") && !d.startsWith("//") && !d.startsWith("/entrar") ? d : "/inicio");
export async function destinoTrasEntrar() {
  const store = await cookies();
  // Si no venía de un enlace, vuelve a la última pantalla que usó (si la recordamos).
  const d = destinoSeguro(store.get(DESTINO)?.value ?? store.get("tlx_ultima")?.value);
  store.delete(DESTINO);
  return d;
}

/**
 * Manda un enlace de acceso al correo. El correo se guarda en una cookie (nunca en la URL) solo para mostrarlo en pantalla.
 * El correo (Resend) trae un código y un botón: cualquiera de los dos sirve.
 */
export async function enviarEnlace(form: FormData) {
  const store0 = await cookies();
  const yaAcepto = store0.get("tlx_terminos")?.value === "1";
  if (!yaAcepto && !form.get("terminos")) redirect("/entrar?e=terminos_requeridos");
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
  const store = await cookies();
  store.set(COOKIE, correo.data, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/entrar" });
  store.set("tlx_enviado", String(Date.now()), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/entrar" });
  store.set("tlx_terminos", "1", { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365, path: "/" });
  // "Mantener sesión": si no lo marca, la sesión dura hasta cerrar el navegador.
  if (form.get("mantener")) store.delete({ name: "tlx_corta", path: "/" });
  else store.set("tlx_corta", "1", { httpOnly: true, secure: true, sameSite: "lax", path: "/" });
  const destino = String(form.get("destino") ?? "");
  if (destino) store.set(DESTINO, destinoSeguro(destino), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/" });
  redirect("/entrar?paso=enviado");
}

export async function otroCorreo(form: FormData) {
  const store = await cookies();
  const correo = store.get(COOKIE)?.value;
  if (form.get("accion") === "reenviar" && correo) {
    const ultimo = Number(store.get("tlx_enviado")?.value ?? 0);
    if (Date.now() - ultimo < 60_000) redirect("/entrar?paso=enviado&e=espera_reenvio");
    const { error } = await (await authClient()).auth.signInWithOtp({ email: correo, options: { shouldCreateUser: true } });
    if (error && /rate limit exceeded/i.test(error.message)) redirect("/entrar?paso=enviado&e=limite_correos");
    store.set("tlx_enviado", String(Date.now()), { httpOnly: true, secure: true, sameSite: "lax", maxAge: 3600, path: "/entrar" });
    redirect("/entrar?paso=enviado&ok=reenviado");
  }
  store.delete({ name: COOKIE, path: "/entrar" });
  redirect("/entrar");
}

/** Paso 2 opcional: entrar escribiendo el código del correo (sirve desde cualquier navegador o celular). */
export async function verificarCodigo(form: FormData) {
  const store = await cookies();
  const correo = store.get(COOKIE)?.value;
  const token = String(form.get("codigo") ?? "").replace(/\D/g, "");
  if (!correo) redirect("/entrar");
  if (token.length < 6 || token.length > 10) redirect("/entrar?paso=enviado&e=codigo_invalido");
  const { data, error } = await (await authClient()).auth.verifyOtp({ email: correo, token, type: "email" });
  if (!error && data.user) {
    await db().rpc("aceptar_invitaciones", { p_profile: data.user.id });
    await db().from("profiles").update({ terms_accepted_at: new Date().toISOString() }).eq("id", data.user.id).is("terms_accepted_at", null);
  }
  if (error) {
    console.error("verificar", error.status, error.code);
    redirect("/entrar?paso=enviado&e=codigo_invalido");
  }
  store.delete({ name: COOKIE, path: "/entrar" });
  redirect(await destinoTrasEntrar());
}
