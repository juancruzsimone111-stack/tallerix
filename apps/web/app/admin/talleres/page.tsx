import { Aviso } from "@/components/app";
import { Tabla, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { cambiarTaller } from "../actions";
import { ShellAdmin } from "../shell";

export default async function Talleres({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requiereAdminTallerix();
  const q = await searchParams;
  const { data } = await db().from("workshops").select("id, name, address, status, tier, score, is_demo, profiles(email)").order("created_at", { ascending: false });
  type T = { id: string; name: string; address: string; status: string; tier: string; score: number | null; is_demo: boolean; profiles: { email: string } | null };
  return (
    <ShellAdmin activo="/admin/talleres" titulo="Talleres">
      <Aviso error={q.e} ok={q.ok} />
      <Tabla columnas={["Taller", "Responsable", "Calificación", "Estado y nivel"]} vacio={!data?.length}>
        {((data ?? []) as unknown as T[]).map((t) => (
          <tr key={t.id}>
            <td className={td}><b className="block">{t.name}{t.is_demo ? " · demo" : ""}</b><span className="text-[13px] text-muted">{t.address}</span></td>
            <td className={td}>{t.profiles?.email ?? "Sin asignar"}</td>
            <td className={td}>{t.score ? `${Math.round(Number(t.score))}/100 · ${t.tier}` : "—"}</td>
            <td className={td}>
              <form action={cambiarTaller} className="flex flex-wrap gap-2">
                <input type="hidden" name="id" value={t.id} />
                <select name="estado" defaultValue={t.status} className={`${campo} w-36`}><option value="pendiente">Pendiente</option><option value="activo">Activo</option><option value="suspendido">Suspendido</option></select>
                <select name="nivel" defaultValue={t.tier} className={`${campo} w-36`}><option value="estandar">Estándar 8%</option><option value="premium">Premium 7%</option><option value="elite">Élite 6%</option></select>
                <button className={btn2}>Guardar</button>
              </form>
            </td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
