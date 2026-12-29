import { db } from "./db";
import { enviarCorreo, escapar, plantilla } from "./correo";
import { SITIO } from "./stripe";
import { enviarWhatsapp, telefonoMx, whatsappConectado, type PlantillaWa } from "./whatsapp";

/**
 * Qué evento sale por qué canal. La plataforma (campana) recibe todo.
 * Correo al cliente: ya lo manda lib/avisos.ts en el momento, así que aquí solo va el del taller.
 * WhatsApp: solo lo crítico (cita, servicio terminado, ventana para aprobar, dinero, no llegó, disputas).
 */
const CANALES: Record<string, { correo: boolean; wa?: string }> = {
  cita_nueva: { correo: true, wa: "tlx_taller_cita_nueva" },
  cita_reprogramada: { correo: true, wa: "tlx_taller_cita_cambio" },
  cita_cancelada: { correo: true, wa: "tlx_taller_cita_cancelada" },
  agenda_dia: { correo: true, wa: "tlx_taller_agenda" },
  recordatorio: { correo: false, wa: "tlx_cliente_recordatorio" },
  servicio_aprobado: { correo: true },
  horario_propuesto: { correo: true, wa: "tlx_cliente_propuesta" },
  propuesta_rechazada: { correo: true },
  garantia_cita: { correo: true, wa: "tlx_taller_garantia" },
  saldo_bajo: { correo: true },
  factura_pendiente: { correo: true },
  adicional_aprobado: { correo: true, wa: "tlx_taller_adicional" },
  adicional_rechazado: { correo: true },
  no_llego: { correo: false, wa: "tlx_cliente_no_llego" },
  disputa_abierta: { correo: true, wa: "tlx_taller_disputa" },
  disputa_por_vencer: { correo: true, wa: "tlx_taller_disputa_vence" },
  disputa_resuelta: { correo: true },
  garantia_reclamada: { correo: true, wa: "tlx_taller_garantia" },
  pago_enviado: { correo: true, wa: "tlx_taller_pago_enviado" },
  cuenta_verificada: { correo: true },
  cuenta_rechazada: { correo: true, wa: "tlx_taller_cuenta_rechazada" },
};

type Fila = { id: number; profile_id: string; rol: string; evento: string; titulo: string; cuerpo: string; link: string | null; correo: string; whatsapp: string;
  profiles: { email: string | null; phone: string | null; notify_email: boolean | null; notify_whatsapp: boolean | null; whatsapp_opt_in: boolean | null; deleted_at: string | null } | null };

/** Manda por correo y WhatsApp los avisos pendientes. Idempotente: cada aviso cambia de estado al enviarse. */
export async function procesarAvisos(limite = 50) {
  const { data, error } = await db().from("avisos")
    .select("id, profile_id, rol, evento, titulo, cuerpo, link, correo, whatsapp, profiles(email, phone, notify_email, notify_whatsapp, whatsapp_opt_in, deleted_at)")
    .or("correo.eq.pendiente,whatsapp.eq.pendiente").gte("created_at", new Date(Date.now() - 3 * 86400_000).toISOString())
    .order("created_at").limit(limite);
  if (error) return { procesados: 0, error: error.message };
  let n = 0;
  for (const a of (data ?? []) as unknown as Fila[]) {
    const p = a.profiles;
    const canal = CANALES[a.evento] ?? { correo: a.rol === "taller" };
    const link = a.link ? `${SITIO}${a.link}` : SITIO;
    let correo = a.correo, wa = a.whatsapp;
    if (correo === "pendiente") {
      const toca = canal.correo && (a.rol === "taller" || ["no_llego", "horario_propuesto", "saldo_bajo"].includes(a.evento)) && p?.email && p.notify_email !== false && !p.deleted_at;
      correo = toca ? ((await enviarCorreo({ para: p!.email!, asunto: a.titulo,
        html: plantilla(escapar(a.titulo), `<p>${escapar(a.cuerpo)}</p><p><a href="${link}" style="display:inline-block;background:#0E1726;color:#F5F3EE;padding:12px 18px;text-decoration:none;font-weight:600">Abrir en Tallerix</a></p><p style="font-size:12px;color:#5B6472">Puedes elegir cómo recibir tus avisos en Mi perfil.</p>`) })).ok ? "enviado" : "error") : "omitido";
    }
    if (wa === "pendiente") {
      const tel = telefonoMx(p?.phone);
      if (!canal.wa || !tel || !p?.notify_whatsapp || !p.whatsapp_opt_in || p.deleted_at) wa = "omitido";
      else if (!whatsappConectado()) wa = "sin_conectar";
      else {
        const plantillaWa: PlantillaWa = { nombre: canal.wa, params: [a.titulo, a.cuerpo], boton: a.link?.replace(/^\//, "") };
        wa = await enviarWhatsapp(tel, plantillaWa);
      }
    }
    await db().from("avisos").update({ correo, whatsapp: wa }).eq("id", a.id);
    n++;
  }
  return { procesados: n };
}

export type Aviso = { id: number; evento: string; titulo: string; cuerpo: string; link: string | null; leido_at: string | null; created_at: string };

export async function avisosDe(perfil: string, limite = 50) {
  const { data } = await db().from("avisos").select("id, evento, titulo, cuerpo, link, leido_at, created_at").eq("profile_id", perfil).order("created_at", { ascending: false }).limit(limite);
  return (data ?? []) as Aviso[];
}

export async function noLeidos(perfil: string) {
  const { count } = await db().from("avisos").select("id", { count: "exact", head: true }).eq("profile_id", perfil).is("leido_at", null);
  return count ?? 0;
}
