import { Aviso, fechaHora } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { cambiarRol, cancelarInvitacion, invitar, quitarMiembro } from "../actions";
import { ShellFlota } from "../shell";

export default async function Equipo({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: miembros }, { data: invitaciones }, { data: vehiculos }] = await Promise.all([
    db().from("company_members").select("profile_id, member_role, profiles(full_name, email)").eq("company_id", empresa.id),
    db().from("company_invites").select("id, email, member_role, created_at").eq("company_id", empresa.id).is("accepted_at", null).order("created_at", { ascending: false }),
    db().from("vehicles").select("fleet_code, driver_profile_id").eq("company_id", empresa.id).is("archived_at", null).not("driver_profile_id", "is", null),
  ]);
  type M = { profile_id: string; member_role: string; profiles: { full_name: string | null; email: string } | null };
  const lista = (miembros ?? []) as unknown as M[];

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/equipo" titulo="Equipo" sub="Administradores ven todo; conductores solo sus vehículos y citas">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Tabla columnas={["Persona", "Rol", "Vehículos", ""]} vacio={!lista.length}>
            {lista.map((m) => {
              const yo = m.profile_id === u.id;
              const suyos = (vehiculos ?? []).filter((v) => v.driver_profile_id === m.profile_id).map((v) => v.fleet_code ?? "s/n");
              return (
                <tr key={m.profile_id}>
                  <td className={td}><b className="block">{m.profiles?.full_name || "Sin nombre"}{yo ? " (tú)" : ""}</b><span className="text-[13px] text-muted">{m.profiles?.email}</span></td>
                  <td className={td}>
                    {yo ? (m.member_role === "admin" ? "Administrador" : "Conductor") : (
                      <form action={cambiarRol} className="flex gap-2">
                        <input type="hidden" name="id" value={m.profile_id} />
                        <select name="rol" defaultValue={m.member_role} className={`${campo} w-40`}><option value="admin">Administrador</option><option value="conductor">Conductor</option></select>
                        <button className={btn2}>Cambiar</button>
                      </form>
                    )}
                  </td>
                  <td className={td}>{suyos.length ? suyos.map((s) => `Unidad ${s}`).join(", ") : "—"}</td>
                  <td className={td}>{!yo && <form action={quitarMiembro}><input type="hidden" name="id" value={m.profile_id} /><button className={btnPeligro}>Quitar</button></form>}</td>
                </tr>
              );
            })}
          </Tabla>
          {(invitaciones ?? []).length > 0 && (
            <Panel titulo="Invitaciones pendientes">
              <ul className="divide-y divide-line">
                {(invitaciones ?? []).map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                    <span><b>{i.email}</b> · {i.member_role === "admin" ? "Administrador" : "Conductor"} <span className="text-muted">· {fechaHora(i.created_at)}</span></span>
                    <form action={cancelarInvitacion}><input type="hidden" name="id" value={i.id} /><button className={btnPeligro}>Cancelar</button></form>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
        <Panel titulo="Invitar a alguien">
          <form action={invitar} className="space-y-3">
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Correo</span><input name="correo" type="email" required className={campo} placeholder="nombre@empresa.com" /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Rol</span>
              <select name="rol" className={campo}><option value="conductor">Conductor</option><option value="admin">Administrador</option></select></label>
            <p className="text-[13px] text-muted">Entra a Tallerix con ese correo y queda en tu equipo automáticamente.</p>
            <BotonEnvio enviando="Invitando…">Invitar</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellFlota>
  );
}
