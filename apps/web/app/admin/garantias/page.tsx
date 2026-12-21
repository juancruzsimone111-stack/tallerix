import Link from "next/link";
import { Aviso, fechaHora } from "@/components/app";
import { Panel, btn, btn2, campo } from "@/components/backoffice";
import { Galeria } from "@/components/galeria";
import { db } from "@/lib/db";
import { mediosDeCita } from "@/lib/media";
import { requiereStaff } from "@/lib/staff";
import { resolverGarantia } from "../actions";
import { ShellAdmin } from "../shell";

type G = { booking_id: string; expires_at: string; claimed_at: string; claim_reason: string; status: string | null; resolution_note: string | null;
  bookings: { work_order: string | null; companies: { legal_name: string } | null; cliente: { full_name: string | null; email: string | null; phone: string | null } | null; workshops: { name: string; phone: string | null } | null; workshop_services: { service_catalog: { name: string } | null } | null } | null };

export default async function Garantias({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; ver?: string }> }) {
  await requiereStaff("garantias");
  const q = await searchParams;
  const abiertas = q.ver !== "resueltas";
  let c = db().from("warranties").select("booking_id, expires_at, claimed_at, claim_reason, status, resolution_note, bookings(work_order, companies(legal_name), cliente:profiles!bookings_customer_profile_id_fkey(full_name, email, phone), workshops(name, phone), workshop_services(service_catalog(name)))").not("claimed_at", "is", null).order("claimed_at", { ascending: false }).limit(100);
  c = abiertas ? c.or("status.is.null,status.neq.resuelta") : c.eq("status", "resuelta");
  const { data } = await c;
  const lista = (data ?? []) as unknown as G[];
  const medios = await Promise.all(lista.map((g) => mediosDeCita(g.booking_id)));
  return (
    <ShellAdmin activo="/admin/garantias" titulo="Garantías" sub={abiertas ? `${lista.length} reclamos abiertos · contacta al taller en menos de 72 h` : "Reclamos resueltos"}
      acciones={<><Link href="/admin/garantias" className={abiertas ? btn : btn2}>Abiertas</Link><Link href="/admin/garantias?ver=resueltas" className={abiertas ? btn2 : btn}>Resueltas</Link></>}>
      <Aviso error={q.e} ok={q.ok} />
      {!lista.length ? <Panel><p className="py-6 text-center text-[14px] text-muted">Sin reclamos {abiertas ? "abiertos" : "resueltos"}.</p></Panel> : (
        <div className="space-y-3">
          {lista.map((g, i) => {
            const b = g.bookings;
            const vencida = Date.now() - new Date(g.claimed_at).getTime() > 72 * 3600e3;
            return (
              <Panel key={g.booking_id} titulo={`${b?.work_order ?? ""} · ${b?.workshop_services?.service_catalog?.name ?? ""}`}>
                <p className="text-[13px]"><span className={vencida && abiertas ? "font-semibold text-err-ink" : "text-muted"}>Reclamada {fechaHora(g.claimed_at)}{vencida && abiertas ? " · más de 72 h sin resolver" : ""}</span> · <Link href={`/admin/citas/${g.booking_id}`} className="font-semibold text-link">Ver cita →</Link></p>
                <div className="mt-2 grid gap-3 md:grid-cols-2 text-[13.5px]">
                  <p><b>Cliente:</b> {b?.companies?.legal_name ?? b?.cliente?.full_name} · {b?.cliente?.email} {b?.cliente?.phone ? `· ${b.cliente.phone}` : ""}</p>
                  <p><b>Taller:</b> {b?.workshops?.name} {b?.workshops?.phone ? `· ${b.workshops.phone}` : ""}</p>
                </div>
                <p className="mt-2 rounded-xl bg-surf px-3 py-2 text-[14.5px]">{g.claim_reason}</p>
                <div className="mt-2"><Galeria medios={medios[i].filter((m) => m.subject === "garantia")} /></div>
                {abiertas ? (
                  <form action={resolverGarantia} className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input type="hidden" name="cita" value={g.booking_id} />
                    <input name="nota" required minLength={5} placeholder="Qué se acordó (ej. el taller recibe la unidad el lunes sin costo)" className={campo} />
                    <button className={btn}>Marcar resuelta</button>
                  </form>
                ) : <p className="mt-2 text-[13.5px]"><b>Resolución:</b> {g.resolution_note ?? "—"}</p>}
              </Panel>
            );
          })}
        </div>
      )}
    </ShellAdmin>
  );
}
