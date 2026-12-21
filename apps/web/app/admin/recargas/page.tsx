import { Aviso, fechaHora, pesos } from "@/components/app";
import { Kpi, Tabla, btn, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { BotonConfirmar } from "@/components/confirmar";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { resolverRecarga } from "../actions";
import { ShellAdmin } from "../shell";

const ESTADO: Record<string, string> = { pendiente: "Pendiente", acreditada: "Acreditada", rechazada: "Rechazada", cancelada: "Cancelada" };
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

export default async function Recargas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; estado?: string; mes?: string; anio?: string }> }) {
  await requiereStaff("recargas");
  const q = await searchParams;
  const anio = Number(q.anio) || new Date().getFullYear();
  let c = db().from("wallet_topups").select("id, amount, reference, status, created_at, resolved_at, note, requested_by, companies(legal_name, rfc), solicito:profiles!wallet_topups_requested_by_fkey(full_name, email), resolvio:profiles!wallet_topups_resolved_by_fkey(full_name, email)").order("created_at", { ascending: false }).limit(500);
  if (q.estado) c = c.eq("status", q.estado);
  if (q.mes) { const m = Number(q.mes); c = c.gte("created_at", `${anio}-${String(m).padStart(2, "0")}-01T00:00:00-06:00`).lt("created_at", m === 12 ? `${anio + 1}-01-01T00:00:00-06:00` : `${anio}-${String(m + 1).padStart(2, "0")}-01T00:00:00-06:00`); }
  else if (q.anio) c = c.gte("created_at", `${anio}-01-01T00:00:00-06:00`).lt("created_at", `${anio + 1}-01-01T00:00:00-06:00`);
  const { data, error } = await c;
  type P = { full_name: string | null; email: string | null } | null;
  type R = { id: string; amount: number; reference: string; status: string; created_at: string; resolved_at: string | null; note: string | null; companies: { legal_name: string; rfc: string | null } | null; solicito: P; resolvio: P };
  const lista = (data ?? []) as unknown as R[];
  const suma = (s: string) => lista.filter((r) => r.status === s).reduce((t, r) => t + Number(r.amount), 0);
  return (
    <ShellAdmin activo="/admin/recargas" titulo="Recargas de saldo" sub="Acredita solo lo que ya ves en el banco con su referencia">
      <Aviso error={q.e ?? (error ? "desconocido" : undefined)} ok={q.ok} />
      <div className="mb-4 grid grid-cols-3 gap-3"><Kpi label="Pendientes" valor={pesos(suma("pendiente"))} tono="warn" /><Kpi label="Acreditadas" valor={pesos(suma("acreditada"))} tono="ok" /><Kpi label="Rechazadas" valor={pesos(suma("rechazada"))} /></div>
      <form className="mb-4 flex flex-wrap gap-2">
        <select name="estado" defaultValue={q.estado ?? ""} className={`${campo} w-40`}><option value="">Todos los estados</option>{Object.entries(ESTADO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <select name="mes" defaultValue={q.mes ?? ""} className={`${campo} w-40`}><option value="">Todo el año</option>{MESES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select name="anio" defaultValue={String(anio)} className={`${campo} w-28`}>{[anio + 1, anio, anio - 1, anio - 2].map((a) => <option key={a}>{a}</option>)}</select>
        <button className={btn}>Filtrar</button><a href="/admin/recargas" className={btn2}>Limpiar</a>
      </form>
      <Tabla fija columnas={["Solicitada", "Empresa", "Referencia", "Monto", "Pidió", "Estado", "Acción"]} vacio={!lista.length}>
        {lista.map((r) => (
          <tr key={r.id}>
            <td className={`${td} whitespace-nowrap`}>{fechaHora(r.created_at)}</td>
            <td className={td}><b className="block">{r.companies?.legal_name}</b><span className="cifra text-[12px] text-muted">{r.companies?.rfc}</span></td>
            <td className={`${td} cifra font-bold`}>{r.reference}</td>
            <td className={`${td} cifra whitespace-nowrap`}>{pesos(r.amount)}</td>
            <td className={td}>{r.solicito?.full_name ?? r.solicito?.email ?? "—"}</td>
            <td className={td}>{ESTADO[r.status]}{r.resolved_at && <span className="block text-[12px] text-muted">{fechaHora(r.resolved_at)} · {r.resolvio?.full_name ?? r.resolvio?.email ?? ""}</span>}{r.note && <span className="block text-[12px] text-muted">{r.note}</span>}</td>
            <td className={td}>
              {r.status === "pendiente" && (
                <form action={resolverRecarga} className="flex min-w-72 flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="nota" placeholder="Nota (obligatoria si rechazas)" className={`${campo} w-full`} />
                  <input type="hidden" name="decision" value="acreditar" />
                  <div className="w-36"><BotonConfirmar variante="primario" titulo={`¿Acreditar ${pesos(r.amount)}?`} confirmar="Sí, acreditar"
                    mensaje={<>Se suma de inmediato al saldo de <b>{r.companies?.legal_name}</b>. Confirma que viste en el banco una transferencia por <b>{pesos(r.amount)}</b> con la referencia <b className="cifra">{r.reference}</b>.</>}>Acreditar</BotonConfirmar></div>
                  <button formAction={resolverRecarga} name="decision" value="rechazar" className={btnPeligro}>Rechazar</button>
                </form>
              )}
            </td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
