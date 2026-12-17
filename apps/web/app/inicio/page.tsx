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
  if (tieneEmpresa && !tieneTaller && !u.esAdmin) redirect("/empresa");
  if (tieneTaller && !tieneEmpresa && !u.esAdmin) redirect("/taller");

  if (!tieneEmpresa && !tieneTaller && !u.esAdmin) {
    return (
      <Pantalla titulo="¡Bienvenido!" sub={u.email}>
        <Tarjeta>
          <p className="text-[15px] text-ink-2">
            Tu cuenta ya está creada, pero todavía no está vinculada a una empresa ni a un taller. En cuanto el equipo de Tallerix te dé
            acceso, vas a ver aquí tu flota o tu agenda.
          </p>
        </Tarjeta>
        <form action="/salir" method="post" className="mt-6">
          <button className="text-[15px] font-bold text-link">Cerrar sesión</button>
        </form>
      </Pantalla>
    );
  }

  return (
    <Pantalla titulo="¿Con qué quieres trabajar?" sub={u.email}>
      <div className="space-y-3">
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
