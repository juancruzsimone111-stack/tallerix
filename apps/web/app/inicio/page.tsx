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
  if (tieneEmpresa && !tieneTaller) redirect("/empresa");
  if (tieneTaller && !tieneEmpresa) redirect("/taller");

  if (!tieneEmpresa && !tieneTaller) {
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
          <Link key={e.id} href="/empresa" className="block">
            <Tarjeta className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="car" /></span>
              <span><b className="block text-[16px]">{e.nombre}</b><span className="text-[13px] text-muted">Empresa · {e.rol === "admin" ? "administrador" : "conductor"}</span></span>
            </Tarjeta>
          </Link>
        ))}
        {u.talleres.map((t) => (
          <Link key={t.id} href="/taller" className="block">
            <Tarjeta className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="calendar" /></span>
              <span><b className="block text-[16px]">{t.nombre}</b><span className="text-[13px] text-muted">Portal del taller</span></span>
            </Tarjeta>
          </Link>
        ))}
      </div>
    </Pantalla>
  );
}
