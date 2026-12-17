"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { enviarCorreo, escapar, plantilla } from "@/lib/correo";

const TIPOS: Record<string, string> = { flota: "Empresa con flota", taller: "Taller", conductor: "Conductor / particular", prensa: "Prensa o alianzas", otro: "Otro" };

const esquema = z.object({
  nombre: z.string().trim().min(2).max(120),
  correo: z.email().max(160),
  telefono: z.string().trim().max(30).optional(),
  empresa: z.string().trim().max(160).optional(),
  tipo: z.enum(["flota", "taller", "conductor", "prensa", "otro"]),
  flota: z.string().trim().max(30).optional(),
  mensaje: z.string().trim().min(10).max(3000),
  acepto: z.literal("on"),
});

export async function enviarContacto(form: FormData) {
  // Trampa para bots: un campo oculto que una persona nunca llena
  if (String(form.get("sitio_web") ?? "")) redirect("/contacto?enviado=1");
  const d = esquema.safeParse(Object.fromEntries(form));
  if (!d.success) {
    const campo = String(d.error.issues[0]?.path[0] ?? "");
    redirect(`/contacto?e=${campo === "acepto" ? "acepto" : "contacto_invalido"}`);
  }
  const v = d.data;
  const correo = v.correo.toLowerCase();

  // Límite simple: máximo 3 mensajes por correo por hora
  const hace1h = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db().from("contact_leads").select("id", { count: "exact", head: true }).eq("email", correo).gte("created_at", hace1h);
  if ((count ?? 0) >= 3) redirect("/contacto?enviado=1");

  const h = await headers();
  await db().from("contact_leads").insert({
    name: v.nombre, email: correo, phone: v.telefono || null, company: v.empresa || null, kind: v.tipo,
    fleet_size: v.flota || null, message: v.mensaje, source: h.get("referer")?.slice(0, 200) ?? null,
  });

  const filas = [
    ["Tipo", TIPOS[v.tipo]], ["Nombre", v.nombre], ["Correo", correo], ["Teléfono", v.telefono], ["Empresa o taller", v.empresa], ["Tamaño de flota", v.flota],
  ].filter(([, x]) => x).map(([k, x]) => `<tr><td style="color:#6B7280;padding:4px 12px 4px 0">${k}</td><td><b>${escapar(String(x))}</b></td></tr>`).join("");

  await Promise.all([
    // Aviso al equipo, con "responder" directo al interesado
    enviarCorreo({
      para: (process.env.CONTACTO_DESTINO ?? "hola@tallerix.mx").split(",").map((x) => x.trim()),
      asunto: `Nuevo contacto (${TIPOS[v.tipo]}): ${v.nombre}`,
      responderA: correo,
      html: plantilla("Nuevo mensaje desde tallerix.mx", `<table style="font-size:14px">${filas}</table><p style="white-space:pre-wrap;background:#F5F5FF;padding:12px;border-radius:10px">${escapar(v.mensaje)}</p>`),
    }),
    // Confirmación al interesado
    enviarCorreo({
      para: correo,
      asunto: "Recibimos tu mensaje · Tallerix",
      html: plantilla(`¡Gracias, ${escapar(v.nombre.split(" ")[0])}!`, `<p style="font-size:15px">Recibimos tu mensaje y te respondemos en menos de un día hábil. Si es urgente, responde a este correo.</p>`),
    }),
  ]);
  redirect("/contacto?enviado=1");
}
