import { Aviso, pesos, fechaHora } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { cambiarRol, cancelarInvitacion, reenviarInvitacion, invitar, quitarMiembro } from "../actions";
import { ShellFlota } from "../shell";

export default async function Equipo({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; codigo?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: miembros }, { data: invitaciones }, { data: vehiculos }] = await Promise.all([
    db().from("company_members").select("profile_id, member_role, active, removed_at, profiles(full_name, email)").eq("company_id", empresa.id),
    db().from("company_invites").select("id, email, full_name, member_role, created_at, expires_at, token, revoked_at").eq("company_id", empresa.id).is("accepted_at", null).is("revoked_at", null).order("created_at", { ascending: false }),
    db().from("vehicles").select("fleet_code, driver_profile_id").eq("company_id", empresa.id).is("archived_at", null).not("driver_profile_id", "is", null),
  ]);
  type M = { profile_id: string; member_role: string; active: boolean; removed_at: string | null; profiles: { full_name: string | null; email: string } | null };
  const todos = (miembros ?? []) as unknown as M[];
  const lista = todos.filter((m) => m.active !== false);
  const bajas = todos.filter((m) => m.active === false);
  // E9 · Penalizaciones por conductor (trimestre): quién provocó cancelaciones tardías o no llegó
  const inicioTrim = new Date(); inicioTrim.setMonth(Math.floor(inicioTrim.getMonth() / 3) * 3, 1); inicioTrim.setHours(0, 0, 0, 0);
  const { data: pen } = await db().from("penalties").select("amount, reason, bookings!inner(company_id, requested_by)").eq("bookings.company_id", empresa.id)
    .eq("target", "empresa").eq("status", "aplicada").gte("created_at", inicioTrim.toISOString());
  const porConductor = new Map<string, { n: number; total: number }>();
  for (const p of (pen ?? []) as unknown as { amount: number; bookings: { requested_by: string | null } }[]) {
    const k = p.bookings.requested_by ?? "sin_dato"; const x = porConductor.get(k) ?? { n: 0, total: 0 };
    porConductor.set(k, { n: x.n + 1, total: x.total + Number(p.amount) });
  }
  const nombreDe = (id: string) => { const m = todos.find((x) => x.profile_id === id); return m ? m.profiles?.full_name ?? m.profiles?.email ?? "Persona" : "Sin dato"; };

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/equipo" titulo="Equipo" sub="Administradores ven todo; conductores solo sus vehículos y citas">
      <Aviso error={q.e} ok={q.ok} />
      {q.codigo && <div className="mb-4 rounded-xl border-2 border-ind bg-card px-5 py-4"><p className="text-[14px]">Código de invitación (vence en 7 días). También se lo mandamos por correo:</p><p className="cifra mt-1 text-[28px] font-semibold tracking-[0.3em]">{q.codigo}</p></div>}
      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <Tabla fija columnas={["Persona", "Rol", "Vehículos", ""]} vacio={!lista.length}>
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
                  <td className={td}>{!yo && <form action={quitarMiembro}><input type="hidden" name="id" value={m.profile_id} /><button className={btnPeligro}>Dar de baja</button></form>}</td>
                </tr>
              );
            })}
          </Tabla>
          {porConductor.size > 0 && (
            <Panel titulo="Cargos por cancelación tardía o no llegar · este trimestre">
              <ul className="divide-y divide-line text-[14px]">
                {[...porConductor.entries()].sort((a, b) => b[1].total - a[1].total).map(([id, x]) => (
                  <li key={id} className="flex justify-between py-2.5"><span>{nombreDe(id)}</span><b className="cifra">{x.n} · {pesos(x.total)}</b></li>
                ))}
              </ul>
            </Panel>
          )}
          {(invitaciones ?? []).length > 0 && (
            <Panel titulo="Invitaciones pendientes">
              <ul className="divide-y divide-line">
                {(invitaciones ?? []).map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                    <span><b>{i.full_name ? `${i.full_name} · ` : ""}{i.email}</b> · {i.member_role === "admin" ? "Administrador" : "Conductor"}
                      <span className="block text-[12.5px] text-muted">{i.token ? <>Código <span className="cifra">{i.token}</span> · </> : null}{i.expires_at ? (new Date(i.expires_at) < new Date() ? "vencido · invita de nuevo" : `vence ${fechaHora(i.expires_at)}`) : `enviada ${fechaHora(i.created_at)}`}</span></span>
                    <span className="flex flex-wrap items-center gap-2">
                      {i.token && <a target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-link" href={`https://wa.me/?text=${encodeURIComponent(`Te invito a Tallerix. Entra a https://tallerix.mx/entrar?destino=/registro con tu correo ${i.email} y escribe el código ${i.token}. Vence en 7 días.`)}`}>WhatsApp</a>}
                      <form action={reenviarInvitacion}><input type="hidden" name="id" value={i.id} /><button className="text-[13px] font-semibold text-link">Reenviar</button></form>
                      <form action={cancelarInvitacion}><input type="hidden" name="id" value={i.id} /><button className={btnPeligro}>Cancelar</button></form>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {bajas.length > 0 && (
            <Panel titulo="Bajas">
              <ul className="divide-y divide-line text-[14px]">
                {bajas.map((m) => <li key={m.profile_id} className="py-2">{m.profiles?.full_name ?? m.profiles?.email} <span className="text-muted">· baja {m.removed_at ? fechaHora(m.removed_at) : ""} · conserva su historial</span></li>)}
              </ul>
            </Panel>
          )}
        </div>
        <Panel titulo="Invitar a alguien">
          <form action={invitar} className="space-y-3">
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Nombre</span><input name="nombre" className={campo} placeholder="Nombre y apellido" /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Correo</span><input name="correo" type="email" required className={campo} placeholder="nombre@empresa.com" /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Rol</span>
              <select name="rol" className={campo}><option value="conductor">Conductor</option><option value="admin">Administrador</option></select></label>
            <p className="text-[13px] text-muted">Le llega un correo con un código de 8 caracteres que vence en 24 horas. Entra con ese correo y escribe el código (o queda en tu equipo automáticamente al entrar).</p>
            <BotonEnvio enviando="Invitando…">Invitar</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellFlota>
  );
}
