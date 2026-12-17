import { Aviso, fechaHora, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Kpi, Panel, Tabla, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { cancelarRecarga, solicitarRecarga } from "../actions";
import { ShellFlota } from "../shell";

const TIPO: Record<string, string> = {
  fondeo: "Recarga acreditada", congelado: "Apartado para cita", descongelado: "Liberado de cita", cargo: "Cargo por servicio",
  devolucion: "Devolución", abono: "Saldo a favor",
};
const ESTADO_RECARGA: Record<string, string> = { pendiente: "Esperando transferencia", acreditada: "Acreditada", rechazada: "Rechazada", cancelada: "Cancelada" };

export default async function Cuenta({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; recarga?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const { data: w } = await db().from("wallets").select("id, balance, frozen").eq("company_id", empresa.id).maybeSingle();
  const [{ data: movs }, { data: recargas }] = await Promise.all([
    w ? db().from("wallet_movements").select("id, type, amount, booking_id, created_at").eq("wallet_id", w.id).order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
    db().from("wallet_topups").select("id, amount, reference, status, created_at, resolved_at, note").eq("company_id", empresa.id).order("created_at", { ascending: false }).limit(30),
  ]);
  const saldo = Number(w?.balance ?? 0), apartado = Number(w?.frozen ?? 0);
  const nueva = (recargas ?? []).find((r) => r.id === q.recarga);

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/cuenta" titulo="Cuenta corriente" sub="Saldo prepagado para los servicios de tu flota">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Disponible" valor={pesos(saldo - apartado)} tono={saldo - apartado < 2000 ? "warn" : "ok"} />
        <Kpi label="Apartado en citas" valor={pesos(apartado)} nota="Se cobra al aprobar cada servicio" />
        <Kpi label="Saldo total" valor={pesos(saldo)} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <Panel titulo="Cargar saldo">
          {nueva && nueva.status === "pendiente" ? (
            <div className="rounded-xl border-2 border-ind bg-ind-l p-4 text-[14px]">
              <p className="font-bold text-ind-d">Solicitud creada. Haz la transferencia SPEI con estos datos:</p>
              <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                <dt className="text-muted">Monto</dt><dd className="font-bold">{pesos(nueva.amount)}</dd>
                <dt className="text-muted">Referencia</dt><dd className="font-mono text-[18px] font-bold tracking-wider">{nueva.reference}</dd>
                <dt className="text-muted">Beneficiario</dt><dd>Tallerix (cuenta concentradora)</dd>
                <dt className="text-muted">CLABE</dt><dd>Se publica al abrir la cuenta bancaria de Tallerix</dd>
              </dl>
              <p className="mt-3 text-muted">Pon la referencia en el concepto. En cuanto llegue, el saldo se acredita y te avisamos.</p>
            </div>
          ) : (
            <form action={solicitarRecarga} className="space-y-3">
              <label className="block">
                <span className="mb-1 block text-[14px] font-bold text-ink-2">Monto a cargar (MXN)</span>
                <input name="monto" inputMode="decimal" required placeholder="20,000" className={campo} />
              </label>
              <div className="flex flex-wrap gap-2 text-[13px] text-muted">Mínimo $500. Por transferencia SPEI con referencia única.</div>
              <BotonEnvio enviando="Creando…">Generar referencia de pago</BotonEnvio>
            </form>
          )}
        </Panel>

        <Panel titulo="Recargas">
          <Tabla columnas={["Fecha", "Referencia", "Monto", "Estado", ""]} vacio={!recargas?.length}>
            {(recargas ?? []).map((r) => (
              <tr key={r.id}>
                <td className={td}>{fechaHora(r.created_at)}</td>
                <td className={`${td} font-mono`}>{r.reference}</td>
                <td className={td}>{pesos(r.amount)}</td>
                <td className={td}>{ESTADO_RECARGA[r.status]}{r.note ? <span className="block text-[12px] text-muted">{r.note}</span> : null}</td>
                <td className={td}>
                  {r.status === "pendiente" && (
                    <form action={cancelarRecarga}><input type="hidden" name="id" value={r.id} /><button className={btnPeligro}>Cancelar</button></form>
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
        </Panel>
      </div>

      <div className="mt-5">
        <Panel titulo="Movimientos">
          <Tabla columnas={["Fecha", "Concepto", "Monto"]} vacio={!movs?.length}>
            {(movs ?? []).map((m) => {
              const entra = ["fondeo", "abono", "devolucion", "descongelado"].includes(m.type);
              return (
                <tr key={m.id}>
                  <td className={td}>{fechaHora(m.created_at)}</td>
                  <td className={td}>{TIPO[m.type] ?? m.type}{m.booking_id ? <a href={`/empresa/citas/${m.booking_id}`} className="ml-2 text-[13px] font-bold text-link">Ver cita</a> : null}</td>
                  <td className={`${td} font-bold ${entra ? "text-ok-ink" : "text-ink"}`}>{entra ? "+" : "−"}{pesos(m.amount)}</td>
                </tr>
              );
            })}
          </Tabla>
        </Panel>
      </div>
    </ShellFlota>
  );
}
