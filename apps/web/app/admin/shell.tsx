import Link from "next/link";
import type { ReactNode } from "react";
import { BackOffice, menuAdmin } from "@/components/backoffice";
import { ROL_STAFF, puede, type Area } from "@/lib/staff";
import { usuarioActual } from "@/lib/sesion";

/** Portal Tallerix: el menú se filtra por el rol de cada persona del equipo. */
export async function ShellAdmin(p: { activo: string; titulo: string; sub?: string; acciones?: ReactNode; children: ReactNode }) {
  const u = await usuarioActual();
  const menu = menuAdmin.filter((m) => puede(u?.staff ?? null, m.area as Area));
  return (
    <BackOffice area={`Portal Tallerix · ${ROL_STAFF[u?.staff ?? ""] ?? "Equipo"}`} menu={menu} activo={p.activo} titulo={p.titulo} sub={p.sub} acciones={p.acciones}
      extra={<><Link href="/inicio" className="block rounded-xl px-3 py-2 text-[14px] font-bold text-tinta-muted hover:text-white">Menú principal</Link></>}>
      {p.children}
    </BackOffice>
  );
}
