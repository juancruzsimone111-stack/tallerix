import Link from "next/link";
import { Aviso, fechaHora, pesos } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { Panel, btn, btn2, campo } from "@/components/backoffice";
import { BotonConfirmar } from "@/components/confirmar";
import { Galeria } from "@/components/galeria";
import { fotos } from "@/lib/citas";
import { db } from "@/lib/db";
import { mediosDeCita } from "@/lib/media";
import { requiereStaff } from "@/lib/staff";
import { resolverDisputa } from "../actions";
import { ShellAdmin } from "../shell";

type P = { full_name: string | null; email: string | null; phone: string | null } | null;
type D = { id: string; reason: string; status: string; created_at: string; booking_id: string; respond_by: string | null; decide_by: string | null; resolution: { decision?: string; nota?: string } | null;
  workshop_response: string | null; workshop_responded_at: string | null;
  bookings: { work_order: string | null; price: number; companies: { legal_name: string; phone: string | null } | null; cliente: P; workshops: { name: string; phone: string | null; profiles: { email: string } | null } | null; workshop_services: { service_catalog: { name: string } | null } | null } | null };

export default async function Disputas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; ver?: string }> }) {
  await requiereStaff("disputas");
  const q = await searchParams;
  const abiertas = q.ver !== "resueltas";
  const { data } = await db().from("disputes")
    .select("id, reason, status, created_at, booking_id, respond_by, decide_by, resolution, workshop_response, workshop_responded_at, bookings(work_order, price, companies(legal_name, phone), cliente:profiles!bookings_customer_profile_id_fkey(full_name, email, phone), workshops(name, phone, profiles!workshops_owner_profile_id_fkey(email)), workshop_services(service_catalog(name)))")
    .eq("status", abiertas ? "abierta" : "resuelta").order("created_at", { ascending: !abiertas ? false : true }).limit(100);
  const lista = (data ?? []) as unknown as D[];
  const [evidencias, medios] = await Promise.all([Promise.all(lista.map((d) => fotos(d.booking_id))), Promise.all(lista.map((d) => mediosDeCita(d.booking_id)))]);
  const ahora = new Date().toISOString();
  const { data: sug } = lista.length ? await db().from("ai_decisions").select("subject_id, output, created_at").eq("agent", "arbitro").in("subject_id", lista.map((d) => d.booking_id)).order("created_at", { ascending: false }) : { data: [] };
  const sugerencia = (id: string) => (sug ?? []).find((x) => x.subject_id === id)?.output as { decision: string; reembolso_sugerido: number; razon: string; confianza: number } | undefined;

  return (
    <ShellAdmin activo="/admin/disputas" titulo="Disputas" sub={abiertas ? `${lista.length} abiertas · el pago queda retenido hasta resolver` : "Historial de disputas resueltas"}
      acciones={<><Link href="/admin/disputas" className={abiertas ? btn : btn2}>Abiertas</Link><Link href="/admin/disputas?ver=resueltas" className={abiertas ? btn2 : btn}>Resueltas</Link></>}>
      <Aviso error={q.e} ok={q.ok} />
      {lista.length === 0 ? <Panel><p className="py-6 text-center text-[14px] text-muted">{abiertas ? "No hay disputas abiertas." : "Sin disputas resueltas todavía."}</p></Panel> : (
        <div className="space-y-4">
          {lista.map((d, i) => {
            const b = d.bookings;
            const cliente = b?.companies?.legal_name ?? b?.cliente?.full_name ?? "Cliente particular";
            const deCliente = medios[i].filter((m) => m.author_role !== "taller" && m.author_role !== "tallerix");
            const deTaller = medios[i].filter((m) => m.author_role === "taller");
            const deTallerix = medios[i].filter((m) => m.author_role === "tallerix");
            return (
              <Panel key={d.id} titulo={`${b?.work_order ?? ""} · ${b?.workshop_services?.service_catalog?.name} · ${pesos(b?.price ?? 0)}`}>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                  <span>Abierta {fechaHora(d.created_at)}</span>
                  {abiertas && d.respond_by && <span className={!d.workshop_response && d.respond_by < ahora ? "font-semibold text-err-ink" : "text-muted"}>Taller responde antes de {fechaHora(d.respond_by)}</span>}
                  {abiertas && d.decide_by && <span className={d.decide_by < ahora ? "font-semibold text-err-ink" : "text-muted"}>Decidir antes de {fechaHora(d.decide_by)}</span>}
                  <Link href={`/admin/citas/${d.booking_id}`} className="font-semibold text-link">Ver cita completa →</Link>
                </div>
                {abiertas && sugerencia(d.booking_id) && (() => { const g = sugerencia(d.booking_id)!; return (
                  <p className="mt-3 rounded-xl border border-vio-b bg-vio-l px-3 py-2 text-[13.5px]"><b className="text-vio">Sugerencia de la IA ({Math.round(g.confianza * 100)}%):</b> {g.decision === "cliente" ? "a favor del cliente" : g.decision === "taller" ? "a favor del taller" : `parcial, devolver ${pesos(g.reembolso_sugerido)}`}. {g.razon} <span className="text-muted">La decisión es tuya.</span></p>
                ); })()}
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl bg-surf p-3">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Cliente · {cliente}</p>
                    <p className="text-[12.5px] text-ink-2">{b?.cliente?.email && <a href={`mailto:${b.cliente.email}`} className="text-link">{b.cliente.email}</a>}{(b?.cliente?.phone ?? b?.companies?.phone) ? ` · ${b?.cliente?.phone ?? b?.companies?.phone}` : ""}</p>
                    <p className="mt-2 text-[14.5px]">{d.reason}</p>
                    <div className="mt-2"><Galeria medios={deCliente} /></div>
                  </div>
                  <div className="rounded-xl bg-surf p-3">
                    <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">Taller · {b?.workshops?.name}</p>
                    <p className="text-[12.5px] text-ink-2">{b?.workshops?.profiles?.email && <a href={`mailto:${b.workshops.profiles.email}`} className="text-link">{b.workshops.profiles.email}</a>}{b?.workshops?.phone ? ` · ${b.workshops.phone}` : ""}</p>
                    <p className="mt-2 text-[14.5px]">{d.workshop_response ?? <span className="text-muted">Aún no responde.</span>}</p>
                    <div className="mt-2"><Galeria medios={[...evidencias[i].map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...deTaller]} /></div>
                  </div>
                </div>
                {deTallerix.length > 0 && <div className="mt-3"><p className="mb-1 text-[12px] font-semibold uppercase text-muted">Archivos de Tallerix</p><Galeria medios={deTallerix} /></div>}
                {abiertas ? (
                  <form action={resolverDisputa} className="mt-4 space-y-2">
                    <input type="hidden" name="cita" value={d.booking_id} />
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px]">
                      <select name="decision" className={campo}>
                        <option value="cliente">A favor del cliente: devolver todo</option>
                        <option value="taller">A favor del taller: liberar el pago</option>
                        <option value="parcial">Parcial: devolver una parte</option>
                      </select>
                      <input name="reembolso" type="number" min={0} step="0.01" placeholder="Monto a devolver" className={campo} />
                    </div>
                    <textarea name="nota" required minLength={5} rows={2} placeholder="Motivo de la decisión (lo ven las dos partes)" className={`${campo} h-auto py-2`} />
                    <CampoArchivos name="medios" carpeta="disputa" max={4} etiqueta="Adjuntar evidencia de Tallerix (opcional)" />
                    <div className="max-w-xs"><BotonConfirmar variante="primario" titulo="¿Resolver la disputa?" confirmar="Sí, resolver" mensaje="El dinero se mueve en este momento y la decisión no se puede deshacer.">Resolver</BotonConfirmar></div>
                    <p className="text-[12px] text-muted">El monto a devolver solo aplica en decisión parcial.</p>
                  </form>
                ) : <p className="mt-3 text-[14px]"><b>Decisión:</b> {d.resolution?.decision} · {d.resolution?.nota}</p>}
              </Panel>
            );
          })}
        </div>
      )}
    </ShellAdmin>
  );
}
