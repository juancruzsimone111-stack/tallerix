import Link from "next/link";
import { notFound } from "next/navigation";
import { Estado, fechaHora, pesos } from "@/components/app";
import { Panel, btn2 } from "@/components/backoffice";
import { Galeria } from "@/components/galeria";
import { Adicionales, Checklist } from "@/components/seguimiento";
import { CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";
import { fotos, seguimiento } from "@/lib/citas";
import { db } from "@/lib/db";
import { mediosDeCita } from "@/lib/media";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../../shell";

export default async function CitaAdmin({ params }: { params: Promise<{ id: string }> }) {
  await requiereStaff("citas");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: b } = await db().from("bookings").select("*, workshops(name, phone, address), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model, plate), companies(legal_name), cliente:profiles!bookings_customer_profile_id_fkey(full_name, email, phone)").eq("id", id).maybeSingle();
  if (!b) notFound();
  const [seg, evid, medios, { data: pago }, { data: eventos }, { data: disputa }, { data: penal }, { data: ia }] = await Promise.all([
    seguimiento(id), fotos(id), mediosDeCita(id),
    db().from("payments").select("id, amount, method, provider, provider_ref, status, held_at, released_at, refund_amount, refunded_at, payment_splits(recipient, amount, rate)").eq("booking_id", id).maybeSingle(),
    db().from("escrow_events").select("type, amount, actor, created_at, payments!inner(booking_id)").eq("payments.booking_id", id).order("created_at"),
    db().from("disputes").select("id, reason, status, resolution, created_at, workshop_response, workshop_responded_at, respond_by, decide_by").eq("booking_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    db().from("penalties").select("target, amount, reason").eq("booking_id", id),
    db().from("ai_decisions").select("agent, outcome, confidence, created_at").eq("subject_id", id).limit(10),
  ]);
  const r = b as unknown as Record<string, unknown> & { work_order: string; status: string; price: number; scheduled_at: string; created_at: string; cancelled_by: string | null; cancel_reason: string | null; cancelled_at: string | null;
    workshops: { name: string; phone: string | null; address: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { fleet_code: string | null; brand: string; model: string; plate: string | null } | null; companies: { legal_name: string } | null; cliente: { full_name: string | null; email: string | null; phone: string | null } | null };
  return (
    <ShellAdmin activo="/admin/citas" titulo={`Orden ${r.work_order}`} sub={`${r.workshop_services?.service_catalog?.name} · ${r.workshops?.name}`} acciones={<Link href="/admin/citas" className={btn2}>← Citas</Link>}>
      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-4">
          <Panel titulo="Resumen">
            <dl className="grid grid-cols-[140px_1fr] gap-y-1.5 text-[14px]">
              <dt className="text-muted">Estado</dt><dd><Estado status={r.status} /></dd>
              <dt className="text-muted">Cita</dt><dd>{fechaHora(r.scheduled_at)}</dd>
              <dt className="text-muted">Cliente</dt><dd>{r.companies?.legal_name ? `${r.companies.legal_name} · ` : ""}{r.cliente?.full_name ?? ""} · {r.cliente?.email}{r.cliente?.phone ? ` · ${r.cliente.phone}` : ""}</dd>
              <dt className="text-muted">Taller</dt><dd>{r.workshops?.name}{r.workshops?.phone ? ` · ${r.workshops.phone}` : ""}</dd>
              <dt className="text-muted">Vehículo</dt><dd>{r.vehicles ? `${r.vehicles.fleet_code ? `Unidad ${r.vehicles.fleet_code} · ` : ""}${r.vehicles.brand} ${r.vehicles.model} · ${r.vehicles.plate ?? ""}` : "—"}</dd>
              <dt className="text-muted">Precio</dt><dd className="cifra">{pesos(Number(r.price))}</dd>
              <dt className="text-muted">Pago</dt><dd>{pago ? `${pago.method} · ${pago.provider} · ${pago.status}${pago.provider_ref ? ` · ${pago.provider_ref}` : ""}${pago.refund_amount ? ` · devuelto ${pesos(Number(pago.refund_amount))}` : ""}` : "—"}</dd>
              <dt className="text-muted">Reparto</dt><dd>{((pago?.payment_splits ?? []) as { recipient: string; amount: number; rate: number }[]).map((s) => `${s.recipient} ${pesos(Number(s.amount))}`).join(" · ") || "—"}</dd>
            </dl>
          </Panel>
          {seg.tareas.length > 0 && <Panel titulo="Avance"><Checklist tareas={seg.tareas} /></Panel>}
          {seg.adicionales.length > 0 && <Panel titulo="Adicionales"><Adicionales adicionales={seg.adicionales} citaId={id} puedeDecidir={false} vista="taller" /></Panel>}
          <Panel titulo="Fotos y video"><Galeria medios={[...evid.map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...medios]} vacio="Sin archivos." /></Panel>
          <DisputaInfo d={disputa as Disputa} vista="empresa" citaId={id} medios={medios} />
          {r.status === "cancelada" && <CancelacionInfo c={{ status: r.status, price: Number(r.price), cancelled_by: r.cancelled_by, cancel_reason: r.cancel_reason, cancelled_at: r.cancelled_at }} penal={penal} vista="cliente" />}
        </div>
        <div className="space-y-4">
          <Panel titulo="Movimientos de dinero">
            <ol className="space-y-2 text-[13.5px]">{((eventos ?? []) as { type: string; amount: number; actor: string; created_at: string }[]).map((e, i) => <li key={i} className="border-l-2 border-line pl-3"><b>{e.type}</b> {pesos(Number(e.amount))}<span className="block text-[12px] text-muted">{fechaHora(e.created_at)} · {e.actor}</span></li>)}</ol>
          </Panel>
          {(ia ?? []).length > 0 && <Panel titulo="Decisiones de IA"><ul className="text-[13px]">{(ia ?? []).map((a, i) => <li key={i}>{a.agent} · {a.outcome} · {Math.round(Number(a.confidence) * 100)}%</li>)}</ul></Panel>}
        </div>
      </div>
    </ShellAdmin>
  );
}
