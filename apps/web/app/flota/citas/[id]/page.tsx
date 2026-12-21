import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso, Estado, fechaHora, pesos } from "@/components/app";
import { Panel, btn2 } from "@/components/backoffice";
import { Galeria } from "@/components/galeria";
import { ListaPendientes } from "@/components/lista-pendientes";
import { Adicionales, Checklist } from "@/components/seguimiento";
import { CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";
import { fotos, seguimiento } from "@/lib/citas";
import { db } from "@/lib/db";
import { mediosDeCita } from "@/lib/media";
import { APROBACION, ordenesEmpresa } from "@/lib/ordenes";
import { pendientesEmpresa } from "@/lib/pendientes";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { resolverCita } from "../../actions";
import { ShellFlota } from "../../shell";

/** Orden de trabajo completa con su bitácora (quién pidió, aprobó, cuándo y qué pasó con el dinero). */
export default async function OrdenDetalle({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const { id } = await params;
  const { e, ok } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: base } = await db().from("bookings").select("id, work_order, company_id").eq("id", id).eq("company_id", empresa.id).maybeSingle();
  if (!base) notFound();
  const [[o], seg, evid, medios, { data: pago }, { data: eventos }, { data: disputa }, { data: penal }, { data: w }, pend] = await Promise.all([
    ordenesEmpresa(empresa.id, { b: base.work_order ?? "" }, 1).then((l) => l.filter((x) => x.id === id)),
    seguimiento(id), fotos(id), mediosDeCita(id),
    db().from("payments").select("id, amount, method, status, held_at, released_at, refund_amount, refunded_at").eq("booking_id", id).maybeSingle(),
    db().from("escrow_events").select("type, amount, actor, created_at, payments!inner(booking_id)").eq("payments.booking_id", id).order("created_at"),
    db().from("disputes").select("id, reason, status, resolution, created_at, workshop_response, workshop_responded_at, respond_by, decide_by").eq("booking_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db().from("penalties").select("target, amount, reason").eq("booking_id", id),
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
    pendientesEmpresa(empresa.id),
  ]);
  if (!o) notFound();
  const bitacora: [string, string | null, string?][] = [
    ["Pedida", o.created_at, o.solicito ?? undefined],
    ["Aprobación del gestor", o.approval_at, o.aprobo ? `${APROBACION[o.approval_status ?? ""]} · ${o.aprobo}${o.approval_note ? ` · “${o.approval_note}”` : ""}` : APROBACION[o.approval_status ?? ""]],
    ["Llegada al taller", o.checkin_at],
    ...seg.adicionales.map((a) => [`Adicional: ${a.description} (${pesos(a.price)})`, a.decided_at ?? a.created_at, a.decided_by ? `${a.status} · ${a.decided_by.replace(/^(empresa|cliente):/, "")}` : "propuesto por el taller"] as [string, string | null, string]),
    ["Trabajo terminado", o.completed_at],
    ["Trabajo aprobado", o.approved_at],
    ...((eventos ?? []) as { type: string; amount: number; actor: string; created_at: string }[]).map((ev) => [`Dinero: ${ev.type} ${pesos(Number(ev.amount))}`, ev.created_at, ev.actor] as [string, string, string]),
  ].filter((x) => x[1]).sort((a, b) => (a[1] ?? "").localeCompare(b[1] ?? "")) as [string, string, string?][];
  const enAprobacion = pend.filter((p) => p.cita === id && p.tipo === "aprobacion");

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/citas" titulo={`Orden ${o.work_order ?? ""}`} sub={`${o.servicio} · ${o.unidad}`}
      acciones={<><Link href="/flota/citas" className={btn2}>← Órdenes</Link><Link href={`/empresa/citas/${o.id}`} className={btn2}>Ver como conductor</Link></>}>
      <Aviso error={e} ok={ok} />
      {enAprobacion.length > 0 && <div className="mb-5"><ListaPendientes lista={enAprobacion} resolver={resolverCita} volver={`/flota/citas/${o.id}`} disponible={Number(w?.balance ?? 0) - Number(w?.frozen ?? 0)} cuenta="/flota/cuenta" /></div>}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <Panel titulo="Resumen">
            <dl className="grid grid-cols-[150px_1fr] gap-y-2 text-[14px]">
              <dt className="text-muted">Estado</dt><dd><Estado status={o.status} /></dd>
              <dt className="text-muted">Cita</dt><dd>{fechaHora(o.scheduled_at)}</dd>
              <dt className="text-muted">Taller</dt><dd>{o.taller}</dd>
              <dt className="text-muted">Unidad</dt><dd>{o.unidad}{o.placas ? ` · ${o.placas}` : ""}</dd>
              <dt className="text-muted">Centro de costo</dt><dd>{o.centro ?? "—"}</dd>
              <dt className="text-muted">Pidió</dt><dd>{o.solicito ?? "—"}</dd>
              <dt className="text-muted">Aprobó</dt><dd>{o.aprobo ?? "—"}</dd>
              <dt className="text-muted">Precio</dt><dd className="cifra">{pesos(o.price)}{o.extras ? ` + ${pesos(o.extras)} adicionales = ${pesos(o.price + o.extras)}` : ""}</dd>
              <dt className="text-muted">Pago</dt><dd>{pago ? `${pago.method === "cuenta_corriente" ? "Cuenta corriente" : "Tarjeta"} · ${pago.status}${pago.refund_amount ? ` · devuelto ${pesos(Number(pago.refund_amount))}` : ""}` : "—"}</dd>
              {o.external_ref && <><dt className="text-muted">Referencia externa</dt><dd className="cifra">{o.external_ref}</dd></>}
            </dl>
            <p className="mt-3 text-[13px] text-muted">El taller emite la factura del servicio a nombre de tu empresa. Tallerix solo factura sus comisiones a talleres y las penalizaciones por cancelación.</p>
          </Panel>
          {seg.tareas.length > 0 && <Panel titulo="Avance"><Checklist tareas={seg.tareas} /></Panel>}
          {seg.adicionales.length > 0 && <Panel titulo="Trabajos adicionales"><Adicionales adicionales={seg.adicionales} citaId={o.id} puedeDecidir={false} precioBase={o.price} /></Panel>}
          {(evid.length > 0 || medios.length > 0) && (
            <Panel titulo="Fotos y video">
              <Galeria medios={[...evid.map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...medios]} />
            </Panel>
          )}
          <DisputaInfo d={disputa as Disputa} vista="empresa" citaId={o.id} medios={medios} />
          {o.status === "cancelada" && <CancelacionInfo c={{ status: o.status, price: o.price, cancelled_by: o.cancelled_by, cancel_reason: o.cancel_reason, cancelled_at: null }} penal={penal} vista="empresa" metodo="cuenta_corriente" />}
        </div>
        <Panel titulo="Bitácora">
          <ol className="space-y-3">
            {bitacora.map(([t, f, quien], i) => (
              <li key={i} className="border-l-2 border-line pl-3">
                <p className="text-[14px] font-semibold">{t}</p>
                <p className="text-[12.5px] text-muted">{f ? fechaHora(f) : ""}{quien ? ` · ${quien}` : ""}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </ShellFlota>
  );
}
