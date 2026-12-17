import { Aviso, Boton, Campo, Pantalla, Tarjeta, Titulo, input, navEmpresa, navParticular, navTaller } from "@/components/app";
import { requiereUsuario } from "@/lib/sesion";
import { guardarPerfil } from "./actions";

export default async function Perfil({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const u = await requiereUsuario();
  const { ok, e } = await searchParams;
  const nav = u.empresas.length ? navEmpresa : u.talleres.length ? navTaller : u.autosPropios ? navParticular : undefined;
  return (
    <Pantalla titulo="Perfil" sub={u.email} nav={nav} activo="/perfil">
      <Aviso error={e} ok={ok ? "Listo, guardamos tus cambios." : undefined} />
      <form action={guardarPerfil}>
        <Campo label="Nombre">
          <input name="nombre" defaultValue={u.nombre ?? ""} className={input} autoComplete="name" />
        </Campo>
        <fieldset className="mb-5">
          <legend className="mb-1.5 text-[14px] font-bold text-ink-2">Apariencia</legend>
          <div className="grid grid-cols-3 gap-2">
            {[["auto", "Como el celular"], ["claro", "Claro"], ["oscuro", "Oscuro"]].map(([v, l]) => (
              <label key={v} className="flex cursor-pointer items-center justify-center rounded-xl border border-line bg-card px-2 py-3 text-center text-[14px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind-l has-[:checked]:text-link">
                <input type="radio" name="tema" value={v} defaultChecked={u.tema === v} className="sr-only" />
                {l}
              </label>
            ))}
          </div>
        </fieldset>
        <Boton type="submit">Guardar</Boton>
      </form>

      {(u.empresas.length > 0 || u.talleres.length > 0) && (
        <>
          <Titulo>Accesos</Titulo>
          <Tarjeta className="space-y-1 text-[15px]">
            {u.empresas.map((x) => <p key={x.id}>{x.nombre} · {x.rol === "admin" ? "administrador" : "conductor"}</p>)}
            {u.talleres.map((x) => <p key={x.id}>{x.nombre} · taller</p>)}
          </Tarjeta>
        </>
      )}

      <div className="mt-6 space-y-2">
        <a href="/inicio" className="block text-[15px] font-bold text-link">Cambiar de cuenta o de vista →</a>
      </div>
      <form action="/salir" method="post" className="mt-6">
        <Boton type="submit" variante="secundario">Cerrar sesión</Boton>
      </form>
    </Pantalla>
  );
}
