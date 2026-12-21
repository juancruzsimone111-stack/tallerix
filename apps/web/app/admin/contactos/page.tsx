import { Aviso, fechaHora } from "@/components/app";
import { Tabla, btn, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { atenderContacto } from "../actions";
import { ShellAdmin } from "../shell";

const TIPO: Record<string, string> = { flota: "Flota", taller: "Taller", conductor: "Particular", prensa: "Prensa", otro: "Otro" };
const ESTADO: Record<string, [string, string]> = { nuevo: ["Nuevo", "bg-warn-l text-warn-ink"], en_proceso: ["En proceso", "bg-ind-l text-ink"], atendido: ["Atendido", "bg-ok-l text-ok-ink"], descartado: ["Descartado", "bg-surf text-muted"] };
const CATEGORIA = ["Venta / demo", "Duda de uso", "Reclamo", "Pago o reembolso", "Alta de taller", "Prensa o alianza", "Otro"];

export default async function Contactos({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; estado?: string; tipo?: string }> }) {
  await requiereStaff("contactos");
  const q = await searchParams;
  let c = db().from("contact_leads").select("*").order("created_at", { ascending: false }).limit(300);
  if (q.estado === "abiertos") c = c.in("status", ["nuevo", "en_proceso"]);
  else if (q.estado) c = c.eq("status", q.estado);
  if (q.tipo) c = c.eq("kind", q.tipo);
  const [{ data }, { data: staff }] = await Promise.all([c, db().from("tallerix_staff").select("profile_id, profiles(full_name, email)").eq("active", true)]);
  const equipo = ((staff ?? []) as unknown as { profile_id: string; profiles: { full_name: string | null; email: string } | null }[]).map((s) => ({ id: s.profile_id, nombre: s.profiles?.full_name ?? s.profiles?.email ?? "" }));
  return (
    <ShellAdmin activo="/admin/contactos" titulo="Contactos y reclamos" sub="Todo lo que llega por la web: ventas, dudas y reclamos. Asigna un responsable y deja nota de lo hecho.">
      <Aviso error={q.e} ok={q.ok} />
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="estado" defaultValue={q.estado ?? ""} className={`${campo} w-44`}><option value="">Todos</option><option value="abiertos">Abiertos</option>{Object.entries(ESTADO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
        <select name="tipo" defaultValue={q.tipo ?? ""} className={`${campo} w-40`}><option value="">Todo tipo</option>{Object.entries(TIPO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <button className={btn}>Filtrar</button><a href="/admin/contactos" className={btn2}>Limpiar</a>
      </form>
      <Tabla fija columnas={["Fecha", "Persona", "Mensaje", "Estado", "Gestión"]} vacio={!data?.length}>
        {(data ?? []).map((c) => (
          <tr key={c.id} className="align-top">
            <td className={`${td} whitespace-nowrap`}>{fechaHora(c.created_at)}<span className="block text-[12px] text-muted">{TIPO[c.kind] ?? c.kind}{c.fleet_size ? ` · ${c.fleet_size}` : ""}</span></td>
            <td className={td}><b className="block">{c.name}</b><a href={`mailto:${c.email}`} className="text-[13px] text-link">{c.email}</a>{c.phone ? <span className="block text-[13px] text-muted">{c.phone}</span> : null}{c.company ? <span className="block text-[13px]">{c.company}</span> : null}</td>
            <td className={`${td} max-w-md whitespace-pre-wrap text-[13px]`}>{c.message}{c.notes && <span className="mt-2 block rounded-lg bg-surf px-2 py-1 text-[12.5px]"><b>Notas:</b> {c.notes}</span>}</td>
            <td className={td}><span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${ESTADO[c.status]?.[1]}`}>{ESTADO[c.status]?.[0] ?? c.status}</span>{c.category && <span className="mt-1 block text-[12px] text-muted">{c.category}</span>}</td>
            <td className={td}>
              <form action={atenderContacto} className="grid min-w-64 gap-1.5">
                <input type="hidden" name="id" value={c.id} />
                <select name="estado" defaultValue={c.status} className={campo}>{Object.entries(ESTADO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
                <select name="categoria" defaultValue={c.category ?? ""} className={campo}><option value="">Categoría…</option>{CATEGORIA.map((x) => <option key={x}>{x}</option>)}</select>
                <select name="responsable" defaultValue={c.assigned_to ?? ""} className={campo}><option value="">Sin responsable</option>{equipo.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
                <input name="nota" placeholder="Agregar nota" className={campo} />
                <button className={btn2}>Guardar</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabla>
      <p className="mt-3 text-[12.5px] text-muted">Nuevo: nadie lo ha visto · En proceso: alguien lo atiende · Atendido: se respondió o resolvió · Descartado: spam o duplicado. Los reclamos sobre una cita también se pueden abrir como disputa desde la cita.</p>
    </ShellAdmin>
  );
}
