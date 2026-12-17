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
    <Pantalla titulo="¿Con qué quieres trabajar?" sub={u.email}>
      <div className="space-y-3">
        <Tarjeta>
          <Link href={tieneAutos ? "/mi" : "/registro/particular"} className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="user" /></span>
            <span><b className="block text-[16px]">Mi auto</b><span className="text-[13px] text-muted">{tieneAutos ? "Cliente particular" : "Registra tu auto para agendar como particular"}</span></span>
          </Link>
        </Tarjeta>
        {u.empresas.map((e) => (
          <Tarjeta key={e.id}>
            <Link href="/empresa" className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="car" /></span>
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
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-vio-l text-vio"><Icon name="shield" /></span>
              <span><b className="block text-[16px]">Panel Tallerix</b><span className="text-[13px] text-muted">Recargas, disputas y talleres</span></span>
            </Tarjeta>
          </Link>
        )}
      </div>
    </Pantalla>
  );
}
