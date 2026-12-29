import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { procesarAvisos } from "@/lib/avisos-envio";
import { resolverDisputasSinRespuesta, reverificarFacturas } from "@/lib/automaticos";

/** Envío de avisos por correo y WhatsApp + agenda del día y recordatorios. Protegido con CRON_SECRET. */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const tipo = new URL(req.url).searchParams.get("tipo");
  if (tipo) await db().rpc("avisos_programados", { p_tipo: tipo });
  const disputas = await resolverDisputasSinRespuesta();
  await reverificarFacturas().catch(() => null);
  const r = await procesarAvisos(300);
  return NextResponse.json({ ...r, disputas });
}
