import { Aviso, fechaHora } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { cambiarRolTaller, invitarAlTaller } from "../actions";
import { ShellPortal } from "../shell";

export const ROLES: Record<string, [string, string]> = {
  dueno: ["Dueño", "Todo, incluidos cobros, equipo y sucursales."],
  administrador: ["Administrador", "Todo menos dar de baja al dueño."],
  operador: ["Operador", "Recibe vehículos, avance, fotos y adicionales."],
  disputas: ["Atención a clientes", "Responde disputas, garantías y reseñas."],
  finanzas: ["Finanzas", "Cobros, facturas y exportaciones."],
};

export default async function EquipoTaller({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const puede = ["dueno", "administrador"].includes(taller.rol);
  const [{ data: m }, { data: inv }] = await Promise.all([
    db().from("workshop_members").select("profile_id, member_role, profiles!workshop_members_profile_id_fkey(full_name, email)").eq("workshop_id", taller.id),
    db().from("workshop_invites").select("id, email, member_role, created_at").eq("workshop_id", taller.id).is("accepted_at", null),
  ]);
  const lista = (m ?? []) as unknown as { profile_id: string; member_role: string; profiles: { full_name: string | null; email: string } | null }[];
  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/equipo" titulo="Equipo y roles" sub="Los talleres no son de una sola persona: da a cada quien el acceso que necesita">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Tabla fija columnas={["Persona", "Rol", ""]} vacio={!lista.length}>
            {lista.map((p) => (
              <tr key={p.profile_id}>
                <td className={td}><b className="block">{p.profiles?.full_name ?? "Sin nombre"}{p.profile_id === u.id ? " (tú)" : ""}</b><span className="text-[13px] text-muted">{p.profiles?.email}</span></td>
                <td className={td}>
                  {!puede || p.member_role === "dueno" || p.profile_id === u.id ? <span>{ROLES[p.member_role]?.[0] ?? p.member_role}</span> : (
                    <form action={cambiarRolTaller} className="flex gap-2"><input type="hidden" name="id" value={p.profile_id} />
                      <select name="rol" defaultValue={p.member_role} className={`${campo} w-48`}>{Object.entries(ROLES).filter(([k]) => k !== "dueno").map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
                      <button className={btn2}>Cambiar</button></form>
                  )}
                </td>
                <td className={td}>{puede && p.member_role !== "dueno" && p.profile_id !== u.id && <form action={cambiarRolTaller}><input type="hidden" name="id" value={p.profile_id} /><input type="hidden" name="quitar" value="si" /><button className={btnPeligro}>Quitar acceso</button></form>}</td>
              </tr>
            ))}
          </Tabla>
          {(inv ?? []).length > 0 && <Panel titulo="Invitaciones pendientes"><ul className="divide-y divide-line text-[14px]">{(inv ?? []).map((i) => <li key={i.id} className="py-2"><b>{i.email}</b> · {ROLES[i.member_role]?.[0]} <span className="text-muted">· {fechaHora(i.created_at)}</span></li>)}</ul></Panel>}
          <Panel titulo="Qué puede hacer cada rol">
            <ul className="space-y-1.5 text-[14px]">{Object.entries(ROLES).map(([k, [t, d]]) => <li key={k}><b>{t}:</b> <span className="text-ink-2">{d}</span></li>)}</ul>
          </Panel>
        </div>
        {puede && (
          <Panel titulo="Invitar a alguien">
            <form action={invitarAlTaller} className="space-y-3">
              <input name="correo" type="email" required placeholder="correo@taller.com" className={campo} />
              <select name="rol" className={campo}>{Object.entries(ROLES).filter(([k]) => k !== "dueno").map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
              <p className="text-[13px] text-muted">Le llega un correo. Al entrar con ese correo queda en tu equipo con ese rol.</p>
              <BotonEnvio enviando="Invitando…">Invitar</BotonEnvio>
            </form>
          </Panel>
        )}
      </div>
    </ShellPortal>
  );
}
