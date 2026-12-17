import Link from "next/link";
import type { ReactNode } from "react";
import { BackOffice, menuFlota } from "@/components/backoffice";

/** Estructura común del back office de flota, con accesos a la app móvil y al panel de Tallerix. */
export function ShellFlota(p: { activo: string; titulo: string; sub?: string; acciones?: ReactNode; children: ReactNode; esAdmin?: boolean; empresa: string }) {
  return (
    <BackOffice area={p.empresa} menu={menuFlota} activo={p.activo} titulo={p.titulo} sub={p.sub} acciones={p.acciones}
      extra={
        <>
          <Link href="/empresa" className="block rounded-xl px-3 py-2 text-[14px] font-bold text-tinta-muted hover:text-white">Ver app móvil</Link>
          {p.esAdmin && <Link href="/admin" className="block rounded-xl px-3 py-2 text-[14px] font-bold text-tinta-muted hover:text-white">Panel Tallerix</Link>}
        </>
      }>
      {p.children}
    </BackOffice>
  );
}
