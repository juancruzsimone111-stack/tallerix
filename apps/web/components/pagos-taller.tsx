import { fechaHora, pesos } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonEnvio } from "@/components/boton-envio";
import { guardarCuentaBanco } from "@/app/portal/actions";
import { ESTADO_PAGO, ocultarClabe, type Cuenta, type Pago } from "@/lib/pagos-taller";

const caja = "rounded-2xl border border-line bg-card p-5";
const campoCls = "h-11 w-full rounded-xl border border-line bg-card px-3 text-[15px] text-ink outline-none focus:border-ink";
const tono = { ok: "bg-ok-l text-ok-ink", warn: "bg-warn-l text-warn-ink", err: "bg-err-l text-err-ink", gray: "bg-surf text-ink-2" } as const;

export function EtiquetaPago({ status }: { status: string }) {
  const e = ESTADO_PAGO[status] ?? { txt: status, tono: "gray" as const };
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${tono[e.tono]}`}>{e.txt}</span>;
}

/** Estado de la cuenta para recibir pagos y formulario para darla de alta o cambiarla. */
export function CuentaBancaria({ activa, revision, rechazada, puedeEditar, volver }: {
  activa: Cuenta | null; revision: Cuenta | null; rechazada: Cuenta | null; puedeEditar: boolean; volver: string;
}) {
  const mostrarForm = puedeEditar && !revision;
  return (
    <section className={caja}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-semibold">Cuenta para recibir pagos</h2>
          <p className="mt-0.5 text-[14px] text-ink-2">Te transferimos por SPEI 2 días hábiles después de que el cliente aprueba.</p>
        </div>
        {activa ? <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${tono.ok}`}>Verificada</span>
          : revision ? <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${tono.gray}`}>En revisión</span>
          : <span className={`rounded-full px-3 py-1 text-[13px] font-semibold ${tono.warn}`}>Pendiente de alta</span>}
      </div>
      {activa && (
        <dl className="mt-4 grid gap-2 text-[14px] sm:grid-cols-4">
          <div><dt className="text-muted">Titular</dt><dd className="font-semibold">{activa.holder_name}</dd></div>
          <div><dt className="text-muted">Banco</dt><dd className="font-semibold">{activa.bank_name}</dd></div>
          <div><dt className="text-muted">CLABE</dt><dd className="cifra font-semibold">{ocultarClabe(activa.clabe)}</dd></div>
          <div><dt className="text-muted">RFC</dt><dd className="cifra font-semibold">{activa.rfc}</dd></div>
        </dl>
      )}
      {revision && (
        <p className="mt-4 rounded-xl bg-surf p-3 text-[14px]">Revisamos tu cuenta {revision.bank_name} {ocultarClabe(revision.clabe)} (enviada el {fechaHora(revision.created_at)}). Normalmente tarda menos de un día hábil; te avisamos al terminar.</p>
      )}
      {rechazada && !revision && (
        <p className="mt-4 rounded-xl bg-err-l p-3 text-[14px] text-err-ink">No pudimos validar la cuenta {ocultarClabe(rechazada.clabe)}: {rechazada.review_note ?? "revisa los datos"}. Cárgala de nuevo.</p>
      )}
      {mostrarForm && (
        <details className="mt-4" open={!activa}>
          <summary className="cursor-pointer text-[15px] font-semibold text-link">{activa ? "Cambiar cuenta" : "Dar de alta mi cuenta"}</summary>
          <form action={guardarCuentaBanco} className="mt-4 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="volver" value={volver} />
            <label className="text-[13px] font-semibold">Titular de la cuenta<input name="titular" required minLength={3} maxLength={120} className={`${campoCls} mt-1`} placeholder="Igual que en tu constancia fiscal" /></label>
            <label className="text-[13px] font-semibold">RFC del titular<input name="rfc" required minLength={12} maxLength={13} className={`${campoCls} cifra mt-1 uppercase`} /></label>
            <label className="text-[13px] font-semibold sm:col-span-2">CLABE interbancaria (18 dígitos)<input name="clabe" required inputMode="numeric" pattern="[0-9 ]{18,22}" className={`${campoCls} cifra mt-1 tracking-[0.08em]`} placeholder="012 180 00123456789 1" /></label>
            <div className="sm:col-span-2">
              <CampoArchivos name="comprobante" bucket="documentos" carpeta="banco" acepta="application/pdf,image/*" max={1} requerido etiqueta="Carátula del estado de cuenta (PDF o foto)" ayuda="Debe verse el titular y la CLABE. Solo la ve el equipo de Tallerix." />
            </div>
            <p className="text-[13px] text-muted sm:col-span-2">La cuenta debe estar a nombre del taller o de su dueño, con el mismo RFC que diste de alta. La revisamos antes del primer pago.</p>
            <div className="sm:col-span-2 sm:max-w-xs"><BotonEnvio enviando="Enviando…">Enviar a revisión</BotonEnvio></div>
          </form>
        </details>
      )}
      {!puedeEditar && !activa && <p className="mt-3 text-[13px] text-muted">Solo el dueño del taller puede dar de alta la cuenta.</p>}
    </section>
  );
}

/** Cómo se calcula el pago: IVA, comisión y retenciones de plataforma digital. */
export function ExplicacionSat({ tasas }: { tasas: Record<string, { isr: number; iva: number; confirmada: boolean }> }) {
  const pf = tasas.fisica;
  const pct = (n: number) => `${(n * 100).toLocaleString("es-MX", { maximumFractionDigits: 2 })}%`;
  return (
    <section className={caja}>
      <h2 className="text-[17px] font-semibold">Cómo se calcula tu pago</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] text-ink-2">
        <li><b className="text-ink">Tú facturas el servicio al cliente</b>, con el total que pagó (IVA incluido). Tallerix no factura servicios.</li>
        <li>Te depositamos ese total <b className="text-ink">con su IVA</b>, menos la comisión de Tallerix (que te facturamos cada mes) y los descuentos pendientes, si los hay.</li>
        <li>Como Tallerix cobra a través de una plataforma digital, la ley nos obliga a <b className="text-ink">retenerte ISR e IVA y enterarlos al SAT</b> a tu nombre (art. 113-A de la Ley del ISR y 18-J de la Ley del IVA).
          {pf && <> Para personas físicas: ISR {pct(pf.isr)} e IVA {pct(pf.iva)} del precio sin IVA.</>} Las personas morales también tienen retención desde 2026.</li>
        <li>Cada mes te enviamos la <b className="text-ink">constancia de retenciones (CFDI de retenciones)</b>, para que acredites lo retenido en tu declaración.</li>
      </ol>
      {pf && !pf.confirmada && <p className="mt-3 text-[13px] text-warn-ink">Tasas en revisión con nuestro contador; si cambian, lo verás aquí antes de tu siguiente pago.</p>}
    </section>
  );
}

/** Transferencias al taller con el desglose completo. */
export function TablaPagos({ pagos, compacta = false }: { pagos: Pago[]; compacta?: boolean }) {
  if (!pagos.length) return <p className="rounded-2xl border border-dashed border-line p-5 text-[14px] text-muted">Aún no hay pagos. Aparecen aquí cuando un cliente aprueba un servicio.</p>;
  if (compacta) return (
    <ul className="space-y-2">
      {pagos.map((p) => (
        <li key={p.id} className="rounded-2xl border border-line bg-card p-4">
          <div className="flex items-start justify-between gap-3"><b className="text-[15px]">{p.servicio}</b><b className="cifra text-[17px] text-ok-ink">{pesos(p.net)}</b></div>
          <p className="mt-1 text-[13px] text-muted">{p.orden ?? ""} · {p.status === "pagado" && p.paid_at ? `Transferido el ${fechaHora(p.paid_at)}` : `Programado para el ${p.scheduled_for.split("-").reverse().join("/")}`}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2"><EtiquetaPago status={p.status} />{p.tracking_key && <span className="cifra text-[12px] text-ink-2">Rastreo {p.tracking_key}</span>}</div>
          <details className="mt-2 text-[13px]"><summary className="cursor-pointer font-semibold text-link">Ver desglose</summary><Desglose p={p} /></details>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-card">
      <table className="w-full min-w-[960px] text-[14px]">
        <thead className="bg-surf text-left text-[12px] uppercase tracking-[0.06em] text-muted">
          <tr>{["Orden", "Servicio", "Cobrado (con IVA)", "Comisión", "Ret. ISR", "Ret. IVA", "Descuentos", "Te depositamos", "Fecha", "Estado"].map((c) => <th key={c} className="px-4 py-3 font-semibold">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {pagos.map((p) => (
            <tr key={p.id}>
              <td className="cifra px-4 py-3"><a href={`/taller/citas/${p.booking_id}`} className="font-bold text-link">{p.orden ?? "Ver"}</a></td>
              <td className="px-4 py-3">{p.servicio}</td>
              <td className="cifra px-4 py-3">{pesos(p.gross)}<span className="block text-[11px] text-muted">IVA {pesos(p.iva)}</span></td>
              <td className="cifra px-4 py-3">{p.commission ? `−${pesos(p.commission)}` : "—"}</td>
              <td className="cifra px-4 py-3">{p.isr_withheld ? `−${pesos(p.isr_withheld)}` : "—"}</td>
              <td className="cifra px-4 py-3">{p.iva_withheld ? `−${pesos(p.iva_withheld)}` : "—"}</td>
              <td className="cifra px-4 py-3">{p.deductions ? `−${pesos(p.deductions)}` : "—"}</td>
              <td className="cifra px-4 py-3 font-bold text-ok-ink">{pesos(p.net)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{p.status === "pagado" && p.paid_at ? fechaHora(p.paid_at) : p.scheduled_for.split("-").reverse().join("/")}
                {p.tracking_key && <span className="cifra block text-[11px] text-muted">Rastreo {p.tracking_key}</span>}</td>
              <td className="px-4 py-3"><EtiquetaPago status={p.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Desglose({ p }: { p: Pago }) {
  const fila = (a: string, b: string, fuerte = false) => <div className={`flex justify-between py-0.5 ${fuerte ? "font-bold" : ""}`}><span>{a}</span><span className="cifra">{b}</span></div>;
  return (
    <div className="mt-2 rounded-xl bg-surf p-3">
      {fila("Cobrado al cliente (con IVA)", pesos(p.gross))}
      {fila("IVA incluido (lo facturas tú)", pesos(p.iva))}
      {p.commission > 0 && fila("Comisión Tallerix", `−${pesos(p.commission)}`)}
      {p.isr_withheld > 0 && fila("Retención ISR (SAT)", `−${pesos(p.isr_withheld)}`)}
      {p.iva_withheld > 0 && fila("Retención IVA (SAT)", `−${pesos(p.iva_withheld)}`)}
      {p.deductions > 0 && fila("Descuentos pendientes", `−${pesos(p.deductions)}`)}
      {fila("Te depositamos", pesos(p.net), true)}
    </div>
  );
}
