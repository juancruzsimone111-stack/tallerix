import { Aviso, Boton, Campo, Pantalla, Tarjeta, Titulo, input, navEmpresa, navParticular, navTaller } from "@/components/app";
import { requiereUsuario } from "@/lib/sesion";
import { db } from "@/lib/db";
import { BotonConfirmar } from "@/components/confirmar";
import { borrarCuenta, guardarPerfil } from "./actions";

export default async function Perfil({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const u = await requiereUsuario();
  const { ok, e } = await searchParams;
  const { data: p } = await db().from("profiles").select("phone, notify_email, notify_whatsapp, notify_cc").eq("id", u.id).maybeSingle();
  const nav = u.empresas.length ? navEmpresa : u.talleres.length ? navTaller : u.autosPropios ? navParticular : undefined;
  return (
    <Pantalla titulo="Perfil" sub={u.email} nav={nav} activo="/perfil">
      <Aviso error={e} ok={ok ? "Listo, guardamos tus cambios." : undefined} />
      <form action={guardarPerfil}>
        <Campo label="Nombre">
          <input name="nombre" defaultValue={u.nombre ?? ""} className={input} autoComplete="name" />
        </Campo>
        <Campo label="Teléfono / WhatsApp (10 dígitos)">
          <input name="telefono" type="tel" inputMode="tel" defaultValue={p?.phone ?? ""} placeholder="Opcional" className={input} autoComplete="tel" />
        </Campo>
        <fieldset className="mb-5">
          <legend className="mb-1.5 text-[14px] font-bold text-ink-2">Avisos</legend>
          <p className="mb-2 text-[13px] text-muted">En la plataforma siempre los ves en la campana. Aquí eliges si también te llegan por correo y WhatsApp. <a href="/avisos" className="font-semibold text-link">Ver mis avisos</a></p>
          <label className="mb-2 flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-[15px]">
            <input type="checkbox" name="aviso_correo" defaultChecked={p?.notify_email ?? true} className="h-5 w-5 accent-[#0E1726]" />
            <span>Por correo<span className="block text-[12.5px] text-muted">Citas, pagos, aprobaciones y disputas.</span></span>
          </label>
          <label className="flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-3 text-[15px]">
            <input type="checkbox" name="aviso_whatsapp" defaultChecked={p?.notify_whatsapp ?? false} className="h-5 w-5 accent-[#0E1726]" />
            <span>Por WhatsApp<span className="block text-[12.5px] text-muted">Solo lo importante: citas, servicio terminado, plazo para aprobar, pagos y reportes. Necesita tu teléfono.</span></span>
          </label>
        </fieldset>
        <Campo label="Copiar mis avisos a otro correo (opcional)" ayuda="Por ejemplo, la persona que paga o te ayuda con el auto.">
          <input name="copia" type="email" defaultValue={p?.notify_cc ?? ""} placeholder="otra@correo.com" className={input} />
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

      <details className="mt-8 rounded-xl border border-err-b bg-card">
        <summary className="cursor-pointer list-none px-4 py-3 text-[15px] font-semibold text-err-ink">Borrar mi cuenta</summary>
        <form action={borrarCuenta} className="border-t border-err-b p-4">
          <p className="mb-3 text-[14px] text-ink-2">Se borran tus datos de contacto y tus vehículos. El historial de citas y pagos se conserva bloqueado el tiempo que exige la ley fiscal. No se puede deshacer.</p>
          <Campo label="Escribe BORRAR para confirmar"><input name="confirmar" required pattern="BORRAR" className={input} autoComplete="off" /></Campo>
          <BotonConfirmar titulo="¿Borrar tu cuenta?" mensaje="Esta acción no se puede deshacer." confirmar="Sí, borrar">Borrar mi cuenta</BotonConfirmar>
        </form>
      </details>
    </Pantalla>
  );
}
