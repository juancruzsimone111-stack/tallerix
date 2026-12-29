import Link from "next/link";
import { Aviso, Pantalla, Tarjeta, Titulo, Vacio, fechaHora, navTaller, pesos } from "@/components/app";
import { TIPO_COBRO, cobrosDelTaller } from "@/lib/cobros";
import { DIAS_DEPOSITO, masDiasHabiles } from "@/lib/dinero";
import { requiereTaller } from "@/lib/sesion";
import { CuentaBancaria, ExplicacionSat, TablaPagos } from "@/components/pagos-taller";
import { cuentasDelTaller, pagosDelTaller, tasasRetencion } from "@/lib/pagos-taller";

const corto = (d: Date) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short" }).format(d).replace(/\./g, "");

export default async function Cobros({ searchParams }: { searchParams: Promise<{ desde?: string; hasta?: string; e?: string; ok?: string }> }) {
  const { taller } = await requiereTaller();
  const q = await searchParams;
  const { cobros, neto, retenido, deudas, enEspera } = await cobrosDelTaller(taller.id, 300);
  const pendientes = deudas.filter((d) => Number(d.remaining) > 0);
  const lista = cobros.filter((c) => (!q.desde || (c.fecha ?? "") >= q.desde) && (!q.hasta || (c.fecha ?? "").slice(0, 10) <= q.hasta));
  const ahora = Date.now();
  const [cuentas, pagos, tasas] = await Promise.all([cuentasDelTaller(taller.id), pagosDelTaller(taller.id, 30), tasasRetencion()]);

  return (
    <Pantalla titulo="Cobros" sub={taller.nombre} nav={navTaller} activo="/taller/cobros">
      <Aviso error={q.e} ok={q.ok} />
      <div className="mb-4 space-y-3">
        <CuentaBancaria {...cuentas} puedeEditar={taller.rol === "dueno"} volver="/taller/cobros" />
        <h2 className="pt-1 text-[16px] font-semibold">Transferencias</h2>
        <TablaPagos pagos={pagos} compacta />
        <details className="rounded-2xl border border-line bg-card"><summary className="cursor-pointer px-4 py-3 text-[14px] font-semibold">Facturas, IVA y retenciones del SAT</summary><div className="px-1 pb-1"><ExplicacionSat tasas={tasas} /></div></details>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Tarjeta><p className="text-[12px] font-medium uppercase text-muted">Liberado</p><p className="cifra text-[22px] font-medium">{pesos(neto)}</p></Tarjeta>
        <Tarjeta><p className="text-[12px] font-medium uppercase text-muted">Retenido en citas</p><p className="cifra text-[22px] font-medium">{pesos(retenido)}</p></Tarjeta>
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-1 text-center text-[11.5px]">
        {[["Retenido", "al agendar"], ["Liberado", "al aprobar el cliente"], ["En tu cuenta", `${DIAS_DEPOSITO} días hábiles después`]].map(([t, d], i) => (
          <li key={t} className="rounded-lg bg-surf px-1 py-2"><b className="block text-[12.5px]">{i + 1}. {t}</b><span className="text-muted">{d}</span></li>
        ))}
      </ol>

      {enEspera.length > 0 && (
        <>
          <Titulo>Esperando respuesta</Titulo>
          <div className="space-y-2">
            {enEspera.map((p) => (
              <Link key={p.cita} href={`/taller/citas/${p.cita}`} className="block">
                <Tarjeta className="border-warn-b">
                  <div className="flex justify-between gap-3"><b className="text-[15px]">{p.servicio}</b><b className="cifra">{pesos(p.monto)}</b></div>
                  <p className="text-[13px] text-warn-ink">{p.estado === "en_disputa" ? "Detenido por una disputa: responde con tu versión y fotos." : `El cliente revisa el trabajo${p.limite ? ` (hasta ${fechaHora(p.limite)})` : ""}.`}</p>
                </Tarjeta>
              </Link>
            ))}
          </div>
        </>
      )}

      {pendientes.length > 0 && (
        <>
          <Titulo>Descuentos pendientes</Titulo>
          {pendientes.map((d) => (
            <Tarjeta key={d.id} className="mb-2 border-warn-b">
              <b className="block text-[15px] text-warn-ink">{pesos(d.remaining)} por descontar</b>
              <span className="text-[13px] text-muted">{d.reason}</span>
            </Tarjeta>
          ))}
        </>
      )}

      <Titulo>Pagos liberados</Titulo>
      <form className="mb-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
        <input type="date" name="desde" defaultValue={q.desde} aria-label="Desde" className="h-10 w-full min-w-0 rounded-lg border border-line bg-card px-2 text-[14px]" />
        <input type="date" name="hasta" defaultValue={q.hasta} aria-label="Hasta" className="h-10 w-full min-w-0 rounded-lg border border-line bg-card px-2 text-[14px]" />
        <button className="h-10 rounded-full bg-ind px-4 text-[14px] font-semibold text-white">Filtrar</button>
      </form>
      {lista.length === 0 ? <Vacio>No hay pagos liberados en esas fechas.</Vacio> : (
        <div className="space-y-2">
          {lista.map((p) => {
            const llega = p.fecha ? masDiasHabiles(p.fecha, DIAS_DEPOSITO) : null;
            return (
              <details key={p.id} className="rounded-xl border border-line bg-card">
                <summary className="flex cursor-pointer list-none justify-between gap-3 px-4 py-3">
                  <span><b className="block text-[15px]">{p.servicio}</b><span className="text-[12.5px] text-muted">{p.orden ? `${p.orden} · ` : ""}{llega ? (llega.getTime() <= ahora ? `En tu cuenta desde ${corto(llega)}` : `Llega el ${corto(llega)}`) : ""}</span></span>
                  <b className="cifra text-ok-ink">{pesos(p.neto)}</b>
                </summary>
                <div className="cifra space-y-1 border-t border-dashed border-line px-4 py-3 text-[13.5px]">
                  {p.tipo !== "servicio" && <p className="font-sans font-semibold text-warn-ink">{TIPO_COBRO[p.tipo]}</p>}
                  <div className="flex justify-between"><span className="font-sans text-muted">Cobro al cliente</span><span>{pesos(p.precio)}</span></div>
                  <div className="flex justify-between"><span className="font-sans text-muted">Comisión Tallerix</span><span>{p.comision ? `−${pesos(p.comision)}` : "$0.00"}</span></div>
                  {p.descuento > 0 && <div className="flex justify-between"><span className="font-sans text-muted">Descuento por cancelación tardía</span><span>−{pesos(p.descuento)}</span></div>}
                  <div className="flex justify-between border-t border-line pt-1 font-semibold"><span className="font-sans">Neto para ti</span><span>{pesos(p.neto)}</span></div>
                  <p className="font-sans text-[12px] text-muted">Liberado {p.fecha ? fechaHora(p.fecha) : "—"} · depósito {llega ? corto(llega) : "—"}</p>
                </div>
              </details>
            );
          })}
        </div>
      )}
    </Pantalla>
  );
}
