import { redirect } from "next/navigation";
import { requiereUsuario } from "./sesion";

export type Area = "inicio" | "metricas" | "citas" | "disputas" | "garantias" | "talleres" | "empresas" | "usuarios" | "recargas" | "pagos" | "facturacion" | "contactos" | "ia" | "ayuda" | "equipo" | "traslados";

/** Qué ve cada rol del equipo de Tallerix. */
export const PERMISOS: Record<string, Area[] | "todo"> = {
  superadmin: "todo",
  operaciones: ["inicio", "metricas", "citas", "traslados", "disputas", "garantias", "talleres", "empresas", "usuarios", "ia", "ayuda"],
  soporte: ["inicio", "citas", "traslados", "disputas", "garantias", "usuarios", "contactos", "ayuda"],
  finanzas: ["inicio", "metricas", "recargas", "pagos", "facturacion", "empresas", "talleres"],
  comercial: ["inicio", "metricas", "contactos", "empresas", "talleres"],
};
export const ROL_STAFF: Record<string, string> = { superadmin: "Superadministrador", operaciones: "Operaciones", soporte: "Soporte", finanzas: "Finanzas", comercial: "Comercial" };

export const puede = (rol: string | null, area: Area) => {
  const p = rol ? PERMISOS[rol] : undefined;
  return p === "todo" || (Array.isArray(p) && p.includes(area));
};

/** Equipo de Tallerix con permiso para el área. */
export async function requiereStaff(area: Area) {
  const u = await requiereUsuario();
  if (!u.esAdmin || !puede(u.staff, area)) redirect(u.esAdmin ? "/admin" : "/inicio");
  return u;
}
