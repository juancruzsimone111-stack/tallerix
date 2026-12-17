import type { ReactNode } from "react";
import { BackOffice, menuAdmin } from "@/components/backoffice";

export function ShellAdmin(p: { activo: string; titulo: string; sub?: string; acciones?: ReactNode; children: ReactNode }) {
  return <BackOffice area="Panel Tallerix" menu={menuAdmin} activo={p.activo} titulo={p.titulo} sub={p.sub} acciones={p.acciones}>{p.children}</BackOffice>;
}
