import { NextResponse } from "next/server";
import { entregarPendientes } from "@/lib/webhooks";

/** Reintento programado de webhooks. Protegido con CRON_SECRET (Vercel lo envía en Authorization). */
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const n = await entregarPendientes(200);
  return NextResponse.json({ delivered: n });
}
