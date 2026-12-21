import { Aviso, fechaHora } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { PERMISOS, ROL_STAFF, requiereStaff } from "@/lib/staff";
import { cambiarStaff, invitarStaff } from "../actions";
import { ShellAdmin } from "../shell";

export default async function EquipoTallerix({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const u = await requiereStaff("equipo");
  const q = await searchParams;
  const [{ data: staff }, { data: inv }] = await Promise.all([
    db().from("tallerix_staff").select("profile_id, staff_role, active, created_at, profiles!tallerix_staff_profile_id_fkey(full_name, email)").order("created_at"),
    db().from("staff_invites").select("id, email, staff_role, created_at").is("accepted_at", null),
  ]);
  const lista = (staff ?? []) as unknown as { profile_id: string; staff_role: string; active: boolean; created_at: string; profiles: { full_name: string | null; email: string } | null }[];
  return (
    <ShellAdmin activo="/admin/equipo" titulo="Equipo Tallerix" sub="Quién entra al Portal Tallerix y qué puede ver">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Tabla fija columnas={["Persona", "Rol", "Desde", ""]} vacio={!lista.length}>
            {lista.map((s) => (
              <tr key={s.profile_id} className={s.active ? "" : "opacity-50"}>
                <td className={td}><b className="block">{s.profiles?.full_name ?? "Sin nombre"}{s.profile_id === u.id ? " (tú)" : ""}</b><span className="text-[13px] text-muted">{s.profiles?.email}</span></td>
                <td className={td}>{s.profile_id === u.id ? ROL_STAFF[s.staff_role] : (
                  <form action={cambiarStaff} className="flex gap-2"><input type="hidden" name="id" value={s.profile_id} />
                    <select name="rol" defaultValue={s.staff_role} className={`${campo} w-44`}>{Object.entries(ROL_STAFF).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><button className={btn2}>Cambiar</button></form>)}</td>
                <td className={`${td} whitespace-nowrap`}>{fechaHora(s.created_at)}</td>
                <td className={td}>{s.profile_id !== u.id && s.active && <form action={cambiarStaff}><input type="hidden" name="id" value={s.profile_id} /><input type="hidden" name="quitar" value="si" /><button className={btnPeligro}>Quitar acceso</button></form>}</td>
              </tr>
            ))}
          </Tabla>
          {(inv ?? []).length > 0 && <Panel titulo="Invitaciones pendientes"><ul className="text-[14px]">{(inv ?? []).map((i) => <li key={i.id}>{i.email} · {ROL_STAFF[i.staff_role]}</li>)}</ul></Panel>}
          <Panel titulo="Qué ve cada rol">
            <ul className="space-y-1.5 text-[13.5px]">{Object.entries(PERMISOS).map(([k, v]) => <li key={k}><b>{ROL_STAFF[k]}:</b> <span className="text-ink-2">{v === "todo" ? "Todo, incluido el equipo" : v.join(", ")}</span></li>)}</ul>
          </Panel>
        </div>
        <Panel titulo="Invitar al equipo">
          <form action={invitarStaff} className="space-y-3">
            <input name="correo" type="email" required placeholder="nombre@tallerix.mx" className={campo} />
            <select name="rol" className={campo}>{Object.entries(ROL_STAFF).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <p className="text-[13px] text-muted">Le llega un correo. Al entrar con ese correo ya ve el Portal Tallerix con su rol.</p>
            <BotonEnvio enviando="Invitando…">Invitar</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellAdmin>
  );
}
