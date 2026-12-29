import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./ui";
import { Campana } from "./campana";
import { Logotipo } from "./marca";

export type ItemMenu = { href: string; label: string; icon: string };

export const menuFlota: ItemMenu[] = [
  { href: "/flota", label: "Tablero", icon: "home" },
  { href: "/flota/pendientes", label: "Pendientes", icon: "bell" },
  { href: "/flota/citas", label: "Órdenes de trabajo", icon: "calendar" },
  { href: "/flota/cuenta", label: "Cuenta corriente", icon: "wallet" },
  { href: "/flota/vehiculos", label: "Vehículos", icon: "car" },
  { href: "/flota/equipo", label: "Equipo", icon: "user" },
  { href: "/flota/centros", label: "Centros de costo", icon: "pin" },
  { href: "/flota/facturas", label: "Facturas", icon: "card" },
  { href: "/flota/configuracion", label: "Configuración", icon: "shield" },
  { href: "/ayuda", label: "Ayuda e instructivos", icon: "documento" },
];

export const menuPortal: ItemMenu[] = [
  { href: "/portal", label: "Tablero", icon: "home" },
  { href: "/portal/casos", label: "Casos abiertos", icon: "bell" },
  { href: "/portal/agenda", label: "Agenda", icon: "calendar" },
  { href: "/portal/servicios", label: "Servicios y repuestos", icon: "card" },
  { href: "/portal/horarios", label: "Horarios", icon: "clock" },
  { href: "/portal/cobros", label: "Cobros", icon: "wallet" },
  { href: "/portal/resenas", label: "Reseñas", icon: "star" },
  { href: "/portal/score", label: "Puntuación y ranking", icon: "grafica" },
  { href: "/portal/perfil", label: "Talleres y perfil", icon: "shield" },
  { href: "/portal/equipo", label: "Equipo y roles", icon: "equipo" },
  { href: "/ayuda", label: "Ayuda e instructivos", icon: "documento" },
];

export const menuAdmin: (ItemMenu & { area: string })[] = [
  { href: "/admin", label: "Inicio", icon: "home", area: "inicio" },
  { href: "/admin/metricas", label: "Métricas", icon: "grafica", area: "metricas" },
  { href: "/admin/citas", label: "Citas", icon: "calendar", area: "citas" },
  { href: "/admin/traslados", label: "Traslados", icon: "truck", area: "traslados" },
  { href: "/admin/disputas", label: "Disputas", icon: "alert", area: "disputas" },
  { href: "/admin/garantias", label: "Garantías", icon: "shield", area: "garantias" },
  { href: "/admin/talleres", label: "Talleres", icon: "llave", area: "talleres" },
  { href: "/admin/empresas", label: "Empresas", icon: "truck", area: "empresas" },
  { href: "/admin/usuarios", label: "Usuarios", icon: "user", area: "usuarios" },
  { href: "/admin/recargas", label: "Recargas", icon: "wallet", area: "recargas" },
  { href: "/admin/pagos", label: "Dinero en custodia", icon: "card", area: "pagos" },
  { href: "/admin/transferencias", label: "Transferencias a talleres", icon: "card", area: "pagos" },
  { href: "/admin/facturacion", label: "Facturación", icon: "documento", area: "facturacion" },
  { href: "/admin/contactos", label: "Contactos y reclamos", icon: "campana", area: "contactos" },
  { href: "/admin/ia", label: "Monitor de IA", icon: "asistente", area: "ia" },
  { href: "/admin/ayuda", label: "Instructivos y FAQ", icon: "lista", area: "ayuda" },
  { href: "/admin/equipo", label: "Equipo Tallerix", icon: "equipo", area: "equipo" },
];

/** Estructura de escritorio: menú lateral (en celular se vuelve un menú desplegable arriba). */
export function BackOffice({ area, menu, activo, titulo, sub, acciones, children, extra }: {
  area: string; menu: ItemMenu[]; activo: string; titulo: string; sub?: string; acciones?: ReactNode; children: ReactNode; extra?: ReactNode;
}) {
  const lista = (
    <nav className="space-y-0.5">
      {menu.map((m) => (
        <Link key={m.href} href={m.href} aria-current={m.href === activo ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium ${m.href === activo ? "bg-white/10 text-white shadow-[inset_3px_0_0_var(--color-senal)]" : "text-tinta-muted hover:bg-white/10 hover:text-white"}`}>
          <Icon name={m.icon} size={19} />
          {m.label}
        </Link>
      ))}
    </nav>
  );
  return (
    <div className="min-h-dvh bg-surf text-ink lg:flex">
      <aside className="hidden w-64 shrink-0 flex-col bg-tinta px-4 py-5 text-white lg:flex">
        <div className="flex items-center justify-between"><Link href="/inicio" className="px-3 text-white" aria-label="Tallerix"><Logotipo alto={26} /></Link><Campana oscura /></div>
        <p className="mb-6 px-3 text-[13px] text-tinta-muted">{area}</p>
        {lista}
        <div className="mt-auto space-y-1 border-t border-white/15 pt-4">
          {extra}
          <Link href="/perfil" className="flex items-center gap-3 rounded-xl px-3 py-2 text-[14px] font-bold text-tinta-muted hover:text-white"><Icon name="user" size={18} />Mi perfil</Link>
          <form action="/salir" method="post"><button className="w-full rounded-xl px-3 py-2 text-left text-[14px] font-bold text-tinta-muted hover:text-white">Cerrar sesión</button></form>
        </div>
      </aside>
      <details className="group bg-tinta text-white lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4">
          <span><Logotipo alto={20} className="inline-block align-middle" /> <span className="text-[13px] text-tinta-muted">· {area}</span></span>
          <span className="text-[14px] font-bold">Menú</span>
        </summary>
        <div className="px-3 pb-4">{lista}<div className="mt-2 border-t border-white/15 pt-2">{extra}<Link href="/perfil" className="block px-3 py-2 text-[14px] font-bold text-tinta-muted">Mi perfil</Link></div></div>
      </details>
      <main className="min-w-0 flex-1 px-5 py-6 lg:px-10 lg:py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.02em] text-ind-d">{titulo}</h1>
            {sub && <p className="text-[15px] text-muted">{sub}</p>}
          </div>
          {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}

export function Kpi({ label, valor, nota, tono }: { label: string; valor: ReactNode; nota?: ReactNode; tono?: "ok" | "warn" | "err" }) {
  const c = tono === "ok" ? "text-ok-ink" : tono === "warn" ? "text-warn-ink" : tono === "err" ? "text-err-ink" : "text-ind-d";
  return (
    <div className="rounded-xl border border-line bg-card p-4">
      <p className="cifra text-[11.5px] uppercase tracking-[0.08em] text-muted">{label}</p>
      <p className={`cifra mt-2 text-[26px] font-medium leading-tight ${c}`}>{valor}</p>
      {nota && <p className="mt-0.5 text-[13px] text-muted">{nota}</p>}
    </div>
  );
}

export function Panel({ titulo, children, acciones }: { titulo?: string; children: ReactNode; acciones?: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-card p-5">
      {(titulo || acciones) && (
        <div className="mb-4 flex items-center justify-between gap-2">
          {titulo && <h2 className="text-[16px] font-bold">{titulo}</h2>}
          {acciones}
        </div>
      )}
      {children}
    </section>
  );
}

/** Barras horizontales simples (sin librerías): nombre, barra proporcional y valor. */
export function Barras({ datos, formato }: { datos: { nombre: string; valor: number }[]; formato: (n: number) => string }) {
  if (!datos.length) return <p className="py-6 text-center text-[14px] text-muted">Sin datos en este periodo.</p>;
  const max = Math.max(...datos.map((d) => d.valor), 1);
  return (
    <ul className="space-y-2.5">
      {datos.map((d) => (
        <li key={d.nombre}>
          <div className="mb-1 flex justify-between gap-2 text-[14px]"><span className="truncate">{d.nombre}</span><b className="shrink-0">{formato(d.valor)}</b></div>
          <div className="h-2.5 rounded-full bg-ind-l"><div className="h-2.5 rounded-full bg-ind" style={{ width: `${Math.max(2, (d.valor / max) * 100)}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}

/** Tabla con scroll horizontal. Con `fija`, la última columna (acciones) queda siempre visible a la derecha. */
export function Tabla({ columnas, children, vacio, fija, mensajeVacio }: { columnas: string[]; children: ReactNode; vacio?: boolean; fija?: boolean; mensajeVacio?: ReactNode }) {
  return (
    <div className={`overflow-x-auto rounded-xl border border-line bg-card ${fija ? "tabla-fija" : ""}`}>
      <table className="w-full min-w-[640px] text-left text-[14px]">
        <thead className="border-b border-line bg-surf text-[12px] uppercase tracking-wide text-muted">
          <tr>{columnas.map((c) => <th key={c} className="whitespace-nowrap px-4 py-3 font-bold">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
      {vacio && <div className="px-4 py-8 text-center text-[14px] text-muted">{mensajeVacio ?? "No hay registros con estos filtros."}</div>}
    </div>
  );
}
export const td = "px-4 py-3 align-middle";

export const btn = "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ind px-4 text-[14px] font-bold text-white disabled:opacity-50";
export const btn2 = "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-ind bg-card px-4 text-[14px] font-bold text-link";
export const btnPeligro = "inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full border-2 border-err-b bg-card px-4 text-[14px] font-bold text-err-ink";
export const campo = "h-10 w-full rounded-xl border border-line bg-card px-3 text-[15px] text-ink outline-none focus:border-ind";

/** Selector de periodo para tableros (por URL: ?p=mes|anterior|90|año). */
export function periodo(p?: string) {
  const hoy = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date()) + "T12:00:00");
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const y = hoy.getFullYear(), m = hoy.getMonth();
  switch (p) {
    case "anterior": return { clave: "anterior", nombre: "Mes anterior", desde: iso(new Date(y, m - 1, 1, 12)), hasta: iso(new Date(y, m, 0, 12)) };
    case "90": return { clave: "90", nombre: "Últimos 90 días", desde: iso(new Date(hoy.getTime() - 89 * 864e5)), hasta: iso(hoy) };
    case "año": return { clave: "año", nombre: "Este año", desde: `${y}-01-01`, hasta: `${y}-12-31` };
    default: return { clave: "mes", nombre: "Este mes", desde: iso(new Date(y, m, 1, 12)), hasta: iso(new Date(y, m + 1, 0, 12)) };
  }
}

export function SelectorPeriodo({ actual, base }: { actual: string; base: string }) {
  const op = [["mes", "Este mes"], ["anterior", "Mes anterior"], ["90", "90 días"], ["año", "Este año"]];
  return (
    <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-card p-1">
      {op.map(([k, l]) => (
        <Link key={k} href={`${base}?p=${k}`} className={`rounded-lg px-3 py-1.5 text-[13px] font-bold ${actual === k ? "bg-ind text-white" : "text-muted"}`}>{l}</Link>
      ))}
    </div>
  );
}
