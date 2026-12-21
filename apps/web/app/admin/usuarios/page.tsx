import { fechaHora } from "@/components/app";
import { Tabla, btn, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

const ROL: Record<string, string> = { cliente: "Particular", taller: "Taller", empresa_admin: "Gestor de flota", conductor: "Conductor", admin: "Tallerix" };

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ b?: string; rol?: string }> }) {
  await requiereStaff("usuarios");
  const q = await searchParams;
  let c = db().from("profiles").select("id, full_name, email, phone, role, created_at, terms_accepted_at, deleted_at").order("created_at", { ascending: false }).limit(300);
  if (q.b) { const t = q.b.replace(/[%_,()]/g, ""); c = c.or(`email.ilike.%${t}%,full_name.ilike.%${t}%,phone.ilike.%${t}%`); }
  if (q.rol) c = c.eq("role", q.rol);
  const [{ data }, { data: conteo }] = await Promise.all([c, db().from("profiles").select("role")]);
  const por = (r: string) => (conteo ?? []).filter((p) => p.role === r).length;
  return (
    <ShellAdmin activo="/admin/usuarios" titulo="Usuarios" sub={Object.entries(ROL).map(([k, t]) => `${por(k)} ${t.toLowerCase()}`).join(" · ")}>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="b" defaultValue={q.b} placeholder="Correo, nombre o teléfono" className={`${campo} w-72`} />
        <select name="rol" defaultValue={q.rol ?? ""} className={`${campo} w-44`}><option value="">Todos los tipos</option>{Object.entries(ROL).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <button className={btn}>Buscar</button>
      </form>
      <Tabla columnas={["Persona", "Tipo", "Teléfono", "Alta", "Términos", "Estado"]} vacio={!data?.length}>
        {(data ?? []).map((p) => (
          <tr key={p.id}>
            <td className={td}><b className="block">{p.full_name ?? "Sin nombre"}</b><a href={`mailto:${p.email}`} className="text-[13px] text-link">{p.email}</a></td>
            <td className={td}>{ROL[p.role] ?? p.role}</td>
            <td className={td}>{p.phone ?? "—"}</td>
            <td className={`${td} whitespace-nowrap`}>{fechaHora(p.created_at)}</td>
            <td className={`${td} whitespace-nowrap`}>{p.terms_accepted_at ? fechaHora(p.terms_accepted_at) : "—"}</td>
            <td className={td}>{p.deleted_at ? <span className="text-muted">Cuenta borrada</span> : "Activa"}</td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
