import Link from "next/link";
import { Aviso, fechaHora } from "@/components/app";
import { Tabla, btn, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

const ESTADO: Record<string, [string, string]> = { pendiente: ["En revisión", "bg-warn-l text-warn-ink"], activo: ["Activo", "bg-ok-l text-ok-ink"], suspendido: ["Suspendido", "bg-err-l text-err-ink"], rechazado: ["Rechazado", "bg-surf text-muted"] };
const NIVEL: Record<string, string> = { estandar: "Estándar", premium: "Premium", elite: "Élite" };

export default async function Talleres({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; estado?: string; b?: string }> }) {
  await requiereStaff("talleres");
  const q = await searchParams;
  let consulta = db().from("workshops").select("id, name, address, status, tier, tier_locked, score, is_demo, created_at, parent_workshop_id, csf_path, location_confirmed_at, profiles!workshops_owner_profile_id_fkey(email)").order("created_at", { ascending: false }).limit(500);
  if (q.estado) consulta = consulta.eq("status", q.estado);
  if (q.b) consulta = consulta.ilike("name", `%${q.b.replace(/[%_]/g, "")}%`);
  const [{ data }, { data: fotos }] = await Promise.all([consulta, db().from("workshop_photos").select("workshop_id")]);
  type T = { id: string; name: string; address: string; status: string; tier: string; tier_locked: boolean; score: number | null; is_demo: boolean; created_at: string; parent_workshop_id: string | null; csf_path: string | null; location_confirmed_at: string | null; profiles: { email: string } | null };
  const nFotos = (id: string) => (fotos ?? []).filter((f) => f.workshop_id === id).length;
  return (
    <ShellAdmin activo="/admin/talleres" titulo="Talleres" sub={`${data?.length ?? 0} talleres`} acciones={<a href="/admin/talleres/asistida" className={btn}>Alta asistida</a>}>
      <Aviso error={q.e} ok={q.ok} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="b" defaultValue={q.b} placeholder="Buscar taller" className={`${campo} w-60`} />
        <select name="estado" defaultValue={q.estado ?? ""} className={`${campo} w-44`}><option value="">Todos</option>{Object.entries(ESTADO).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
        <button className={btn}>Filtrar</button><Link href="/admin/talleres" className={btn2}>Limpiar</Link>
      </form>
      <Tabla fija columnas={["Taller", "Responsable", "Alta", "Requisitos", "Puntuación", "Nivel", "Estado", ""]} vacio={!data?.length}>
        {((data ?? []) as unknown as T[]).map((t) => (
          <tr key={t.id}>
            <td className={td}><b className="block">{t.name}{t.is_demo ? " · demo" : ""}{t.parent_workshop_id ? " · sucursal" : ""}</b><span className="text-[13px] text-muted">{t.address}</span></td>
            <td className={td}>{t.profiles?.email ?? "Sin asignar"}</td>
            <td className={`${td} whitespace-nowrap`}>{fechaHora(t.created_at)}</td>
            <td className={`${td} whitespace-nowrap text-[13px]`}>{t.csf_path ? "✓ Constancia" : "✗ Constancia"} · {t.location_confirmed_at ? "✓ Mapa" : "✗ Mapa"} · {nFotos(t.id)} fotos</td>
            <td className={`${td} cifra`}>{t.score ? `${(Number(t.score) / 20).toFixed(1)} / 5` : "—"}</td>
            <td className={td}>{NIVEL[t.tier] ?? t.tier}{t.tier_locked ? " · fijo" : ""}</td>
            <td className={td}><span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${ESTADO[t.status]?.[1]}`}>{ESTADO[t.status]?.[0] ?? t.status}</span></td>
            <td className={td}><Link href={`/admin/talleres/${t.id}`} className="whitespace-nowrap text-[13px] font-bold text-link">{t.status === "pendiente" ? "Revisar alta" : "Ver"}</Link></td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
