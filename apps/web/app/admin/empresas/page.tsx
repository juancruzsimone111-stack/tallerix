import { fechaHora, pesos } from "@/components/app";
import { Tabla, btn, campo, td } from "@/components/backoffice";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { autorizarTarjeta } from "../actions";
import { ShellAdmin } from "../shell";

export default async function EmpresasAdmin({ searchParams }: { searchParams: Promise<{ b?: string; ok?: string }> }) {
  await requiereStaff("empresas");
  const q = await searchParams;
  let c = db().from("companies").select("id, legal_name, rfc, fleet_size, created_at, csf_path, card_allowed, requires_approval, wallets(balance, frozen), company_members(member_role, active), vehicles(id)").order("created_at", { ascending: false }).limit(300);
  if (q.b) c = c.ilike("legal_name", `%${q.b.replace(/[%_]/g, "")}%`);
  const { data } = await c;
  type E = { id: string; legal_name: string; rfc: string | null; fleet_size: string | null; created_at: string; csf_path: string | null; card_allowed: boolean; requires_approval: boolean; wallets: { balance: number; frozen: number }[] | { balance: number; frozen: number } | null; company_members: { member_role: string; active: boolean }[]; vehicles: { id: string }[] };
  const lista = (data ?? []) as unknown as E[];
  const csf = await urlsFirmadas("documentos", lista.map((e) => e.csf_path?.replace(/^documentos\//, "")).filter((x): x is string => !!x));
  return (
    <ShellAdmin activo="/admin/empresas" titulo="Empresas" sub={`${lista.length} empresas con flota`}>
      {q.ok && <p className="mb-3 rounded-xl border border-ok-b bg-ok-l px-4 py-2 text-[14px] font-semibold text-ok-ink">Guardado.</p>}
      <form className="mb-4 flex gap-2"><input name="b" defaultValue={q.b} placeholder="Buscar empresa" className={`${campo} w-72`} /><button className={btn}>Buscar</button></form>
      <Tabla fija columnas={["Empresa", "Alta", "Flota", "Equipo", "Saldo", "Constancia", "Tarjeta corporativa"]} vacio={!lista.length}>
        {lista.map((e) => {
          const w = Array.isArray(e.wallets) ? e.wallets[0] : e.wallets;
          return (
            <tr key={e.id}>
              <td className={td}><b className="block">{e.legal_name}</b><span className="cifra text-[12px] text-muted">{e.rfc ?? "Sin RFC"}</span></td>
              <td className={`${td} whitespace-nowrap`}>{fechaHora(e.created_at)}</td>
              <td className={td}>{e.vehicles.length} unidades<span className="block text-[12px] text-muted">{e.fleet_size}</span></td>
              <td className={td}>{e.company_members.filter((m) => m.active && m.member_role === "admin").length} gestores · {e.company_members.filter((m) => m.active && m.member_role !== "admin").length} conductores</td>
              <td className={`${td} cifra whitespace-nowrap`}>{w ? `${pesos(Number(w.balance) - Number(w.frozen))} disp.` : "—"}</td>
              <td className={td}>{e.csf_path ? <a href={csf[e.csf_path.replace(/^documentos\//, "")]} target="_blank" rel="noreferrer" className="font-semibold text-link underline">Ver</a> : <span className="text-err-ink">Falta</span>}</td>
              <td className={td}><form action={autorizarTarjeta} className="flex items-center gap-2"><input type="hidden" name="id" value={e.id} /><select name="tarjeta" defaultValue={e.card_allowed ? "si" : "no"} className={`${campo} w-28`}><option value="no">No</option><option value="si">Autorizada</option></select><button className="text-[13px] font-semibold text-link">Guardar</button></form></td>
            </tr>
          );
        })}
      </Tabla>
    </ShellAdmin>
  );
}
