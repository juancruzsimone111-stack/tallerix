import { type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { descargarFactura } from "@/lib/facturapi";
import { usuarioActual } from "@/lib/sesion";

/** Descarga PDF/XML de una factura: equipo de Tallerix o el taller dueño de la factura. */
export async function GET(req: NextRequest) {
  const u = await usuarioActual();
  const id = req.nextUrl.searchParams.get("id") ?? "";
  const f = req.nextUrl.searchParams.get("f") === "xml" ? "xml" : "pdf";
  if (!u) return new Response("Sin sesión", { status: 401 });
  const { data } = await db().from("workshop_invoices").select("workshop_id, period").eq("facturapi_id", id).maybeSingle();
  if (!data || (!u.esAdmin && !u.talleres.some((t) => t.id === data.workshop_id))) return new Response("Sin permiso", { status: 403 });
  const r = await descargarFactura(id, f);
  if (!r) return new Response("No disponible", { status: 404 });
  return new Response(r.body, { headers: { "Content-Type": f === "pdf" ? "application/pdf" : "application/xml", "Content-Disposition": `attachment; filename="tallerix-${data.period}.${f}"` } });
}
