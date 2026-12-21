import { libroExcel, respuestaExcel } from "@/lib/excel";
import { usuarioActual } from "@/lib/sesion";

/** Plantilla para la carga masiva de vehículos (con una fila de ejemplo). */
export async function GET() {
  const u = await usuarioActual();
  if (!u?.empresas.some((e) => e.rol === "admin")) return Response.json({ error: "sin_permiso" }, { status: 403 });
  const buf = await libroExcel("Vehículos", [
    { titulo: "unidad", ancho: 12 }, { titulo: "marca*", ancho: 16 }, { titulo: "modelo*", ancho: 16 }, { titulo: "anio*", ancho: 8 },
    { titulo: "placas", ancho: 12 }, { titulo: "vin", ancho: 22 }, { titulo: "km", ancho: 10 }, { titulo: "centro_de_costo", ancho: 20 }, { titulo: "correo_conductor", ancho: 28 },
  ], [["0413", "Nissan", "NV200", 2023, "ABC1234", "3N6CM0KN5PK000001", 45200, "Reparto Norte", "conductor@empresa.com"]]);
  return respuestaExcel(buf, "tallerix-plantilla-vehiculos.xlsx");
}
