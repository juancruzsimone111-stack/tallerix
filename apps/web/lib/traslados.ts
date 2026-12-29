import { randomBytes } from "node:crypto";
import { db } from "./db";
import { enviarCorreo, escapar, plantilla } from "./correo";

/** Módulo de trasladistas: quién lleva el vehículo al taller (ida) y quién lo regresa (vuelta). */
export type Modo = "conductor" | "externo" | "taller";
export type Traslado = {
  id: string; booking_id: string; leg: "ida" | "vuelta"; mode: Modo; status: string;
  driver_name: string | null; driver_phone: string | null; driver_email: string | null;
  pickup_address: string | null; pickup_at: string | null; dropoff_address: string | null;
  token: string | null; pin?: string | null; id_photo?: string | null; fee: number; notes: string | null; odometer_pickup: number | null; fuel_pickup: string | null;
  photos_pickup: string[]; photos_delivery: string[]; picked_up_at: string | null; delivered_at: string | null; created_at: string;
};

export const MODO: Record<Modo, string> = {
  conductor: "La persona que pidió la cita o el conductor de la flota (con su app)",
  externo: "Trasladista externo (sin cuenta: recibe un enlace)",
  taller: "El taller pasa por el vehículo",
};
export const MODO_CORTO: Record<Modo, string> = { conductor: "Conductor", externo: "Trasladista externo", taller: "Recolección del taller" };
export const ESTADO_TRASLADO: Record<string, string> = {
  programado: "Programado", en_camino: "En camino a recoger", recogido: "Vehículo recogido", entregado: "Entregado", cancelado: "Cancelado",
};
export const SIGUIENTE: Record<string, { estado: string; texto: string } | undefined> = {
  programado: { estado: "en_camino", texto: "Voy en camino" },
  en_camino: { estado: "recogido", texto: "Ya recogí el vehículo" },
  recogido: { estado: "entregado", texto: "Entregué el vehículo" },
};

export const nuevoToken = () => randomBytes(9).toString("base64url");
export const enlaceTraslado = (token: string) => `https://tallerix.mx/traslado/${token}`;

export async function trasladosDeCita(bookingId: string) {
  const { data } = await db().from("vehicle_transfers").select("*").eq("booking_id", bookingId).order("leg");
  return (data ?? []) as Traslado[];
}

export function enlaceWhatsApp(t: Traslado, vehiculo: string, fecha: string) {
  if (!t.token) return null;
  const texto = `Hola${t.driver_name ? ` ${t.driver_name}` : ""}. Te toca llevar ${vehiculo} al taller (${fecha}). Aquí está todo: dirección, código de llegada y dónde subir las fotos: ${enlaceTraslado(t.token)}`;
  const tel = (t.driver_phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${tel.length === 10 ? `52${tel}` : tel}?text=${encodeURIComponent(texto)}`;
}

export async function avisarTrasladista(t: Traslado, vehiculo: string, taller: string, fecha: string) {
  if (!t.driver_email || !t.token) return;
  try {
    await enviarCorreo({
      para: t.driver_email,
      asunto: `Traslado al taller · ${vehiculo}`,
      html: plantilla("Tienes un traslado", `<p>Hola${t.driver_name ? ` ${escapar(t.driver_name)}` : ""}.</p>
        <p>Te toca llevar <b>${escapar(vehiculo)}</b> a <b>${escapar(taller)}</b> el <b>${escapar(fecha)}</b>.</p>
        ${t.pickup_address ? `<p>Lo recoges en: ${escapar(t.pickup_address)}</p>` : ""}
        <p>En este enlace tienes la dirección del taller, el código que muestras al llegar y dónde subir las fotos del vehículo:</p>
        <p style="margin:20px 0 0"><a href="${enlaceTraslado(t.token)}" style="background:#0E1726;color:#fff;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:600">Abrir el traslado</a></p>`),
    });
  } catch (e) { console.error("aviso traslado", e); }
}
