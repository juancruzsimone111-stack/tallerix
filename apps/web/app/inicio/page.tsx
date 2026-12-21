import Link from "next/link";
import { redirect } from "next/navigation";
import { Pantalla, Tarjeta } from "@/components/app";
import { Icon } from "@/components/ui";
import { requiereUsuario } from "@/lib/sesion";

/** Decide a dónde va cada quien: empresa, taller o elegir si tiene ambos. */
export default async function Inicio() {
  const u = await requiereUsuario();
  const tieneEmpresa = u.empresas.length > 0;
  const tieneTaller = u.talleres.length > 0;
  const tieneAutos = u.autosPropios > 0;
  const total = Number(tieneEmpresa) + Number(tieneTaller) + Number(tieneAutos);
  if (!u.esAdmin && total === 1) redirect(tieneEmpresa ? "/empresa" : tieneTaller ? "/taller" : "/mi");
  if (!u.esAdmin && total === 0) redirect("/registro");
  return (
    <Pantalla titulo="Menú principal" sub={`Elige el espacio que quieres abrir · ${u.email}`}>
      <div className="space-y-3">
        {(tieneAutos || u.esAdmin) && (
          <Tarjeta>
            <Link href={tieneAutos ? "/mi" : "/registro/particular"} className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="car" /></span>
              <span><b className="block text-[16px]">Mis vehículos</b><span className="text-[13px] text-muted">Agenda y sigue el servicio de tus autos</span></span>
            </Link>
          </Tarjeta>
        )}
        {u.empresas.map((e) => (
          <Tarjeta key={e.id}>
            <Link href="/empresa" className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="truck" /></span>
              <span><b className="block text-[16px]">{e.nombre}</b><span className="text-[13px] text-muted">Empresa · {e.rol === "admin" ? "administrador" : "conductor"}</span></span>
            </Link>
            {e.rol === "admin" && <Link href="/flota" className="mt-3 block border-t border-line pt-3 text-[14px] font-bold text-link">Back office de flota (computadora) →</Link>}
          </Tarjeta>
        ))}
        {u.talleres.map((t) => (
          <Tarjeta key={t.id}>
            <Link href="/taller" className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="calendar" /></span>
              <span><b className="block text-[16px]">{t.nombre}</b><span className="text-[13px] text-muted">Agenda del taller</span></span>
            </Link>
            <Link href="/portal" className="mt-3 block border-t border-line pt-3 text-[14px] font-bold text-link">Back office del taller (computadora) →</Link>
          </Tarjeta>
        ))}
        {u.esAdmin && (
          <Link href="/admin" className="block">
            <Tarjeta className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind text-white"><Icon name="shield" /></span>
              <span><b className="block text-[16px]">Portal Tallerix</b><span className="text-[13px] text-muted">Operación de la compañía: casos, talleres, clientes y métricas</span></span>
            </Tarjeta>
          </Link>
        )}
      </div>
    </Pantalla>
  );
}
