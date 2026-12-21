import { type NextRequest } from "next/server";
import { libroExcel, respuestaExcel } from "@/lib/excel";
import { APROBACION, ordenesEmpresa } from "@/lib/ordenes";
import { usuarioActual } from "@/lib/sesion";

const f = (iso: string | null) => (iso ? new Date(iso) : null);

/** Excel de órdenes de trabajo con los filtros aplicados. */
export async function GET(request: NextRequest) {
  const u = await usuarioActual();
  const empresa = u?.empresas.find((e) => e.rol === "admin");
  if (!u || !empresa) return Response.json({ error: "sin_permiso" }, { status: 403 });
  const p = Object.fromEntries(request.nextUrl.searchParams);
  const lista = await ordenesEmpresa(empresa.id, p, 10000);
  const buf = await libroExcel("Órdenes de trabajo", [
    { titulo: "Orden", ancho: 11 }, { titulo: "Cita", ancho: 18, formato: "dd/mm/yyyy hh:mm" }, { titulo: "Estado", ancho: 13 }, { titulo: "Aprobación", ancho: 12 },
    { titulo: "Servicio", ancho: 26 }, { titulo: "Código", ancho: 10 }, { titulo: "Taller", ancho: 24 }, { titulo: "Unidad", ancho: 26 }, { titulo: "Placas", ancho: 10 },
    { titulo: "Centro de costo", ancho: 18 }, { titulo: "Pidió", ancho: 22 }, { titulo: "Aprobó", ancho: 22 },
    { titulo: "Precio", ancho: 12, formato: '"$"#,##0.00' }, { titulo: "Adicionales", ancho: 12, formato: '"$"#,##0.00' }, { titulo: "Total", ancho: 12, formato: '"$"#,##0.00' },
    { titulo: "Pedida", ancho: 18, formato: "dd/mm/yyyy hh:mm" }, { titulo: "Llegada", ancho: 18, formato: "dd/mm/yyyy hh:mm" }, { titulo: "Terminada", ancho: 18, formato: "dd/mm/yyyy hh:mm" },
    { titulo: "Aprobada", ancho: 18, formato: "dd/mm/yyyy hh:mm" }, { titulo: "Referencia externa", ancho: 16 }, { titulo: "Notas", ancho: 30 },
  ], lista.map((o) => [
    o.work_order, f(o.scheduled_at), o.status, APROBACION[o.approval_status ?? ""] ?? "", o.servicio, o.codigo, o.taller, o.unidad, o.placas, o.centro, o.solicito, o.aprobo,
    o.price, o.extras, o.price + o.extras, f(o.created_at), f(o.checkin_at), f(o.completed_at), f(o.approved_at), o.external_ref, o.approval_note ?? o.cancel_reason,
  ]));
  return respuestaExcel(buf, `tallerix-ordenes-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
