import { Aviso, fechaHora, pesos } from "@/components/app";
import { Tabla, btn, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { resolverRecarga } from "../actions";
import { ShellAdmin } from "../shell";

const ESTADO: Record<string, string> = { pendiente: "Pendiente", acreditada: "Acreditada", rechazada: "Rechazada", cancelada: "Cancelada" };

export default async function Recargas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requiereAdminTallerix();
  const q = await searchParams;
  const { data } = await db().from("wallet_topups").select("id, amount, reference, status, created_at, note, companies(legal_name)").order("created_at", { ascending: false }).limit(200);
  type R = { id: string; amount: number; reference: string; status: string; created_at: string; note: string | null; companies: { legal_name: string } | null };
  const lista = (data ?? []) as unknown as R[];
  return (
    <ShellAdmin activo="/admin/recargas" titulo="Recargas de saldo" sub="Acredita solo lo que ya ves en el banco">
      <Aviso error={q.e} ok={q.ok} />
      <Tabla columnas={["Fecha", "Empresa", "Referencia", "Monto", "Estado", "Acción"]} vacio={!lista.length}>
        {lista.map((r) => (
          <tr key={r.id}>
            <td className={td}>{fechaHora(r.created_at)}</td>
            <td className={td}>{r.companies?.legal_name}</td>
            <td className={`${td} font-mono font-bold`}>{r.reference}</td>
            <td className={td}>{pesos(r.amount)}</td>
            <td className={td}>{ESTADO[r.status]}{r.note && <span className="block text-[12px] text-muted">{r.note}</span>}</td>
            <td className={td}>
              {r.status === "pendiente" && (
                <form action={resolverRecarga} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="nota" placeholder="Nota (obligatoria si rechazas)" className={`${campo} w-56`} />
                  <button name="decision" value="acreditar" className={btn}>Acreditar</button>
                  <button name="decision" value="rechazar" className={btnPeligro}>Rechazar</button>
                </form>
              )}
            </td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
