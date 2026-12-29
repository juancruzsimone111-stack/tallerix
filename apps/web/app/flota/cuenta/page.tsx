import { Aviso, fechaHora, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Kpi, Panel, Tabla, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { CampoArchivos } from "@/components/archivos";
import { cancelarRecarga, solicitarRecarga } from "../actions";
import { ShellFlota } from "../shell";

const TIPO: Record<string, string> = {
  fondeo: "Recarga acreditada", congelado: "Apartado para cita", descongelado: "Liberado de cita", cargo: "Cargo por servicio",
  devolucion: "Devolución", abono: "Saldo a favor",
};
const ESTADO_RECARGA: Record<string, string> = { pendiente: "Esperando transferencia", acreditada: "Acreditada", rechazada: "Rechazada", cancelada: "Cancelada" };

export default async function Cuenta({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; recarga?: string; tipo?: string; desde?: string; hasta?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const empresaCsf = Boolean((await db().from("companies").select("csf_path").eq("id", empresa.id).maybeSingle()).data?.csf_path);
  const q = await searchParams;
  const { data: w } = await db().from("wallets").select("id, balance, frozen").eq("company_id", empresa.id).maybeSingle();
  const [{ data: movs }, { data: recargas }] = await Promise.all([
    w ? (() => {
      let m = db().from("wallet_movements").select("id, type, amount, booking_id, created_at, bookings(work_order, workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model))").eq("wallet_id", w.id).order("created_at", { ascending: false }).limit(300);
      if (q.tipo) m = m.eq("type", q.tipo);
      if (q.desde) m = m.gte("created_at", `${q.desde}T00:00:00-06:00`);
      if (q.hasta) m = m.lte("created_at", `${q.hasta}T23:59:59-06:00`);
      return m;
    })() : Promise.resolve({ data: [] }),
    db().from("wallet_topups").select("id, amount, reference, status, created_at, resolved_at, note").eq("company_id", empresa.id).order("created_at", { ascending: false }).limit(30),
  ]);
  const saldo = Number(w?.balance ?? 0), apartado = Number(w?.frozen ?? 0);
  const nueva = (recargas ?? []).find((r) => r.id === q.recarga);
  type Mov = { id: string; type: string; amount: number; booking_id: string | null; created_at: string; bookings: { work_order: string | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { fleet_code: string | null; brand: string; model: string } | null } | null };
  const lista = (movs ?? []) as unknown as Mov[];
  // Saldo después de cada movimiento (solo cuando no hay filtros: se reconstruye hacia atrás desde el saldo actual)
  const efecto = (m: Mov) => (m.type === "fondeo" || m.type === "abono" || m.type === "devolucion" ? Number(m.amount) : m.type === "cargo" ? -Number(m.amount) : 0);
  let corrido = saldo;
  const saldoTras = new Map<string, number>();
  if (!q.tipo && !q.desde && !q.hasta) for (const m of lista) { saldoTras.set(m.id, corrido); corrido -= efecto(m); }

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
                <dt className="text-muted">Referencia</dt><dd className="cifra text-[18px] font-bold tracking-wider">{nueva.reference}</dd>
                <dt className="text-muted">Beneficiario</dt><dd>Tallerix (cuenta concentradora)</dd>
                <dt className="text-muted">CLABE</dt><dd>Se publica al abrir la cuenta bancaria de Tallerix</dd>
              </dl>
              <p className="mt-3 text-muted">Pon la referencia en el concepto. En cuanto llegue, el saldo se acredita y te avisamos.</p>
            </div>
          ) : (
            <form action={solicitarRecarga} className="space-y-3">
              {!empresaCsf && <CampoArchivos name="csf" bucket="documentos" carpeta="csf" acepta="application/pdf,image/*" max={1} requerido etiqueta="Constancia de situación fiscal (PDF)" ayuda="La pedimos una sola vez, antes de la primera recarga." />}
              <label className="block">
                <span className="mb-1 block text-[14px] font-bold text-ink-2">Monto a cargar (MXN)</span>
                <input name="monto" inputMode="decimal" required placeholder="20,000" className={campo} />
              </label>
              <div className="flex flex-wrap gap-2 text-[13px] text-muted">Mínimo $500. Por transferencia SPEI con referencia única.</div>
              <BotonEnvio enviando="Creando…">Generar referencia</BotonEnvio>
            </form>
          )}
          <div className="mt-5 space-y-2 border-t border-line pt-4 text-[13.5px]">
            <p className="font-semibold">Formas de pagar los servicios</p>
            <p><b>1. Saldo por SPEI (recomendado).</b> Transfieres y cada servicio se descuenta al aprobarlo. Pronto con CLABE propia de tu empresa (Stripe) para que se acredite sola.</p>
            <p><b>2. Tarjeta corporativa.</b> Si tu empresa lo autoriza, cada cita aprobada se cobra a la tarjeta registrada. Pídela a Tallerix.</p>
            <p className="text-muted"><b>3. Domiciliación.</b> En evaluación: cargo automático a tu cuenta bancaria cada vez que se aprueba un servicio.</p>
          </div>
        </Panel>

        <Panel titulo="Recargas">
          <Tabla columnas={["Fecha", "Referencia", "Monto", "Estado", ""]} vacio={!recargas?.length}>
            {(recargas ?? []).map((r) => (
              <tr key={r.id}>
                <td className={td}>{fechaHora(r.created_at)}</td>
                <td className={`${td} cifra`}>{r.reference}</td>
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
          <form className="mb-3 grid gap-2 sm:grid-cols-4">
            <select name="tipo" defaultValue={q.tipo ?? ""} className={campo}><option value="">Todos los conceptos</option>{Object.entries(TIPO).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            <input type="date" name="desde" defaultValue={q.desde} className={campo} aria-label="Desde" />
            <input type="date" name="hasta" defaultValue={q.hasta} className={campo} aria-label="Hasta" />
            <button className="h-10 rounded-full bg-ind px-4 text-[14px] font-bold text-white">Filtrar</button>
          </form>
          <Tabla columnas={["Fecha", "Concepto", "Orden", "Monto", "Saldo"]} vacio={!lista.length}>
            {lista.map((m) => {
              const entra = ["fondeo", "abono", "devolucion", "descongelado"].includes(m.type);
              const b = m.bookings;
              return (
                <tr key={m.id}>
                  <td className={`${td} whitespace-nowrap`}>{fechaHora(m.created_at)}</td>
                  <td className={td}><b className="block">{TIPO[m.type] ?? m.type}</b>{b && <span className="text-[13px] text-muted">{b.workshop_services?.service_catalog?.name} · {b.vehicles?.fleet_code ? `Unidad ${b.vehicles.fleet_code}` : `${b.vehicles?.brand ?? ""} ${b.vehicles?.model ?? ""}`}</span>}</td>
                  <td className={`${td} cifra whitespace-nowrap`}>{m.booking_id ? <a href={`/flota/citas/${m.booking_id}`} className="font-bold text-link">{b?.work_order ?? "Ver"}</a> : "—"}</td>
                  <td className={`${td} cifra whitespace-nowrap font-bold ${entra ? "text-ok-ink" : "text-ink"}`}>{entra ? "+" : "−"}{pesos(m.amount)}</td>
                  <td className={`${td} cifra whitespace-nowrap text-muted`}>{saldoTras.has(m.id) ? pesos(saldoTras.get(m.id)!) : "—"}</td>
                </tr>
              );
            })}
          </Tabla>
          <p className="mt-2 text-[12.5px] text-muted">“Apartado” y “Liberado” no cambian tu saldo total: solo reservan dinero mientras la cita está en curso.</p>
        </Panel>
      </div>
    </ShellFlota>
  );
}
