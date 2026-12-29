import { Aviso, fechaHora, pesos } from "@/components/app";
import { Kpi, Panel, Tabla, btn2, td } from "@/components/backoffice";
import { EtiquetaPago } from "@/components/pagos-taller";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { marcarFallido, marcarTransferidos, revisarCuentaBanco } from "../actions";
import { ShellAdmin } from "../shell";

type Cuenta = { id: string; holder_name: string; rfc: string; clabe: string; bank_name: string | null; proof_path: string | null; created_at: string; workshops: { name: string } | null };
type Pago = { id: string; net: number; gross: number; scheduled_for: string; status: string; tracking_key: string | null; paid_at: string | null; workshops: { name: string } | null; bookings: { work_order: string | null } | null; workshop_bank_accounts: { clabe: string; bank_name: string | null } | null };

/** Transferencias SPEI a talleres: verificar cuentas, exportar el lote del día y marcar lo pagado. */
export default async function Transferencias({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requiereStaff("pagos");
  const q = await searchParams;
  const hoy = new Date().toISOString().slice(0, 10);
  const [cuentasR, pagosR, hechosR] = await Promise.all([
    db().from("workshop_bank_accounts").select("id, holder_name, rfc, clabe, bank_name, proof_path, created_at, workshops(name)").eq("status", "pendiente").order("created_at"),
    db().from("workshop_payouts").select("id, net, gross, scheduled_for, status, tracking_key, paid_at, workshops(name), bookings(work_order), workshop_bank_accounts(clabe, bank_name)")
      .in("status", ["programado", "en_proceso", "sin_cuenta", "sin_factura", "fallido"]).order("scheduled_for").limit(300),
    db().from("workshop_payouts").select("id, net, gross, scheduled_for, status, tracking_key, paid_at, workshops(name), bookings(work_order), workshop_bank_accounts(clabe, bank_name)")
      .eq("status", "pagado").order("paid_at", { ascending: false }).limit(30),
  ]);
  const cuentas = (cuentasR.data ?? []) as unknown as Cuenta[];
  const pagos = (pagosR.data ?? []) as unknown as Pago[];
  const hechos = (hechosR.data ?? []) as unknown as Pago[];
  const rutas = cuentas.map((c) => c.proof_path).filter(Boolean) as string[];
  const firmadas = rutas.length ? (await db().storage.from("documentos").createSignedUrls(rutas, 3600)).data ?? [] : [];
  const url = new Map(firmadas.map((f) => [f.path, f.signedUrl]));
  const tocan = pagos.filter((p) => p.status === "programado" && p.scheduled_for <= hoy);
  const sinCuenta = pagos.filter((p) => p.status === "sin_cuenta");
  const suma = (l: Pago[]) => l.reduce((t, p) => t + Number(p.net), 0);

  return (
    <ShellAdmin activo="/admin/transferencias" titulo="Transferencias a talleres" sub="SPEI por lotes: 2 días hábiles después de que el cliente aprueba"
      acciones={<a href="/admin/transferencias/csv" className={btn2}>Descargar lote de hoy (CSV)</a>}>
      <Aviso error={q.e} ok={q.ok} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Toca transferir hoy" valor={pesos(suma(tocan))} nota={`${tocan.length} pagos`} tono={tocan.length ? "warn" : undefined} />
        <Kpi label="Programado (próximos días)" valor={pesos(suma(pagos.filter((p) => p.status === "programado" && p.scheduled_for > hoy)))} />
        <Kpi label="Sin cuenta verificada" valor={pesos(suma(sinCuenta))} nota={`${sinCuenta.length} pagos esperando`} />
        <Kpi label="Cuentas por verificar" valor={String(cuentas.length)} tono={cuentas.length ? "warn" : undefined} />
      </div>

      <div className="space-y-4">
        <Panel titulo="1. Cuentas por verificar">
          {!cuentas.length ? <p className="text-[14px] text-muted">No hay cuentas pendientes.</p> : (
            <ul className="divide-y divide-line">
              {cuentas.map((c) => (
                <li key={c.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-[14px]">
                  <div>
                    <b>{c.workshops?.name}</b> · {c.holder_name} · <span className="cifra">{c.rfc}</span>
                    <span className="block cifra text-ink-2">{c.bank_name} · CLABE {c.clabe}</span>
                    <span className="block text-[12px] text-muted">Cargada {fechaHora(c.created_at)} · Revisa que titular, RFC y CLABE coincidan con la carátula.{c.proof_path && url.get(c.proof_path) && <> <a href={url.get(c.proof_path)!} target="_blank" className="font-semibold text-link">Ver carátula</a></>}</span>
                  </div>
                  <form action={revisarCuentaBanco} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    <input name="nota" placeholder="Motivo si la rechazas" className="h-10 w-52 rounded-xl border border-line bg-card px-3 text-[14px]" />
                    <button name="decision" value="rechazar" className={btn2}>Rechazar</button>
                    <button className="h-10 rounded-xl bg-ink px-4 text-[14px] font-semibold text-card">Verificar</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel titulo="2. Pagos por transferir">
          <p className="mb-3 text-[13.5px] text-ink-2">Descarga el CSV, cárgalo en la banca empresarial y, ya enviado, escribe aquí la clave de rastreo de cada SPEI. El taller recibe el aviso por la plataforma, correo y WhatsApp.</p>
          <form action={marcarTransferidos}>
            <Tabla columnas={["", "Fecha", "Taller", "Orden", "Cuenta", "Neto", "Estado", "Clave de rastreo"]} vacio={!pagos.length}>
              {pagos.map((p) => (
                <tr key={p.id}>
                  <td className={td}>{(p.status === "programado" || p.status === "en_proceso") && <input type="checkbox" name="pago" value={p.id} defaultChecked={p.scheduled_for <= hoy} />}</td>
                  <td className={`${td} whitespace-nowrap`}>{p.scheduled_for.split("-").reverse().join("/")}</td>
                  <td className={td}>{p.workshops?.name}</td>
                  <td className={`${td} cifra`}>{p.bookings?.work_order ?? "—"}</td>
                  <td className={`${td} cifra`}>{p.workshop_bank_accounts ? `${p.workshop_bank_accounts.bank_name ?? ""} ··${p.workshop_bank_accounts.clabe.slice(-4)}` : "—"}</td>
                  <td className={`${td} cifra font-bold`}>{pesos(Number(p.net))}</td>
                  <td className={td}><EtiquetaPago status={p.status} /></td>
                  <td className={td}>{(p.status === "programado" || p.status === "en_proceso") ? <input name={`rastreo_${p.id}`} placeholder="Ej. MBAN0100…" className="h-9 w-44 rounded-lg border border-line bg-card px-2 font-mono text-[13px]" />
                    : p.status === "fallido" ? <span className="text-[12px] text-err-ink">Corrige la cuenta del taller</span> : <span className="text-[12px] text-muted">Espera la cuenta</span>}</td>
                </tr>
              ))}
            </Tabla>
            {tocan.length > 0 && <button className="mt-3 h-11 rounded-xl bg-ink px-5 text-[15px] font-semibold text-card">Marcar seleccionados como transferidos</button>}
          </form>
        </Panel>

        <Panel titulo="3. Últimas transferencias">
          <Tabla columnas={["Transferido", "Taller", "Orden", "Neto", "Rastreo", ""]} vacio={!hechos.length}>
            {hechos.map((p) => (
              <tr key={p.id}>
                <td className={`${td} whitespace-nowrap`}>{p.paid_at ? fechaHora(p.paid_at) : "—"}</td>
                <td className={td}>{p.workshops?.name}</td>
                <td className={`${td} cifra`}>{p.bookings?.work_order ?? "—"}</td>
                <td className={`${td} cifra`}>{pesos(Number(p.net))}</td>
                <td className={`${td} cifra`}>{p.tracking_key}</td>
                <td className={td}><form action={marcarFallido}><input type="hidden" name="id" value={p.id} /><button className="text-[13px] font-semibold text-err-ink">Lo devolvió el banco</button></form></td>
              </tr>
            ))}
          </Tabla>
        </Panel>
      </div>
    </ShellAdmin>
  );
}
