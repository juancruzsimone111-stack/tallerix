import { cobrosDelTaller, TIPO_COBRO } from "@/lib/cobros";
import { DIAS_DEPOSITO, masDiasHabiles } from "@/lib/dinero";
import { libroExcel, respuestaExcel } from "@/lib/excel";
import { usuarioActual } from "@/lib/sesion";

export async function GET() {
  const u = await usuarioActual();
  const t = u?.talleres[0];
  if (!t) return Response.json({ error: "sin_permiso" }, { status: 403 });
  const { cobros } = await cobrosDelTaller(t.id, 5000);
  const buf = await libroExcel("Cobros", [
    { titulo: "Liberado", ancho: 18, formato: "dd/mm/yyyy hh:mm" }, { titulo: "Depósito estimado", ancho: 16, formato: "dd/mm/yyyy" }, { titulo: "Orden", ancho: 11 },
    { titulo: "Servicio", ancho: 28 }, { titulo: "Tipo", ancho: 26 }, { titulo: "Cobro al cliente", ancho: 14, formato: '"$"#,##0.00' },
    { titulo: "Comisión Tallerix", ancho: 14, formato: '"$"#,##0.00' }, { titulo: "Descuentos", ancho: 12, formato: '"$"#,##0.00' }, { titulo: "Neto", ancho: 12, formato: '"$"#,##0.00' },
  ], cobros.map((c) => [c.fecha ? new Date(c.fecha) : null, c.fecha ? masDiasHabiles(c.fecha, DIAS_DEPOSITO) : null, c.orden, c.servicio, TIPO_COBRO[c.tipo] || "Servicio", c.precio, c.comision, c.descuento, c.neto]));
  return respuestaExcel(buf, `tallerix-cobros-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
