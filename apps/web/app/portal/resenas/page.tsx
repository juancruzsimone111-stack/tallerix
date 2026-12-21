import { Aviso, fechaHora } from "@/components/app";
import { Kpi, Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { responderResena } from "../actions";
import { ShellPortal } from "../shell";

type R = { id: string; rating: number; comment: string | null; workshop_reply: string | null; created_at: string; tags: string[] | null;
  bookings: { workshop_id: string; work_order: string | null; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { brand: string; model: string; fleet_code: string | null } | null; companies: { legal_name: string } | null; cliente: { full_name: string | null } | null } | null };
const ETQ: Record<string, string> = { puntual: "Puntual", prolijo: "Prolijo", rapido: "Rápido", amable: "Amable", buen_precio: "Buen precio", explico_bien: "Explicó bien" };

export default async function Resenas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; ver?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const { data } = await db().from("reviews")
    .select("id, rating, comment, workshop_reply, created_at, tags, bookings!inner(workshop_id, work_order, workshop_services(service_catalog(name)), vehicles(brand, model, fleet_code), companies(legal_name), cliente:profiles!bookings_customer_profile_id_fkey(full_name))")
    .eq("bookings.workshop_id", taller.id).order("created_at", { ascending: false }).limit(100);
  const todas = (data ?? []) as unknown as R[];
  const lista = q.ver === "sin_responder" ? todas.filter((r) => !r.workshop_reply) : q.ver === "bajas" ? todas.filter((r) => r.rating <= 3) : todas;
  const prom = todas.length ? (todas.reduce((s, r) => s + r.rating, 0) / todas.length).toFixed(1) : "—";
  const sinResp = todas.filter((r) => !r.workshop_reply).length;

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/resenas" titulo="Reseñas">
      <Aviso error={q.e} ok={q.ok} />
      <div className="mb-4 grid grid-cols-3 gap-3"><Kpi label="Promedio" valor={`${prom} ★`} /><Kpi label="Reseñas" valor={todas.length} /><Kpi label="Sin responder" valor={sinResp} tono={sinResp ? "warn" : "ok"} /></div>
      <nav className="mb-4 flex flex-wrap gap-2">{[["", "Todas"], ["sin_responder", `Sin responder (${sinResp})`], ["bajas", "3 ★ o menos"]].map(([k, t]) => <a key={k} href={`/portal/resenas${k ? `?ver=${k}` : ""}`} className={`rounded-full border px-3.5 py-1.5 text-[13.5px] font-semibold ${(q.ver ?? "") === k ? "border-ink bg-ind text-white" : "border-line bg-card"}`}>{t}</a>)}</nav>
      {lista.length === 0 ? <Panel><p className="py-6 text-center text-[14px] text-muted">Aún no tienes reseñas.</p></Panel> : (
        <div className="space-y-3">
          {lista.map((r) => (
            <Panel key={r.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-[18px] text-senal">{"★".repeat(r.rating)}<span className="text-line">{"★".repeat(5 - r.rating)}</span></b>
                <span className="text-[13px] text-muted">{r.bookings?.work_order} · {fechaHora(r.created_at)}</span>
              </div>
              <p className="mt-1 text-[13.5px] text-ink-2">{r.bookings?.companies?.legal_name ?? r.bookings?.cliente?.full_name ?? "Cliente"} · {r.bookings?.workshop_services?.service_catalog?.name} · {r.bookings?.vehicles ? `${r.bookings.vehicles.fleet_code ? `Unidad ${r.bookings.vehicles.fleet_code} · ` : ""}${r.bookings.vehicles.brand} ${r.bookings.vehicles.model}` : ""}</p>
              {(r.tags ?? []).length > 0 && <p className="mt-2 flex flex-wrap gap-1">{(r.tags ?? []).map((t) => <span key={t} className="rounded-full border border-line bg-surf px-2 py-0.5 text-[12px]">{ETQ[t] ?? t}</span>)}</p>}
              {r.comment && <p className="mt-2 text-[15px]">{r.comment}</p>}
              {r.workshop_reply ? (
                <p className="mt-3 rounded-xl bg-surf px-4 py-3 text-[14px]"><b>Tu respuesta:</b> {r.workshop_reply}</p>
              ) : (
                <form action={responderResena} className="mt-3 flex gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="respuesta" required minLength={2} placeholder="Responde con amabilidad (es pública)" className={campo} />
                  <button className={btn2}>Responder</button>
                </form>
              )}
            </Panel>
          ))}
        </div>
      )}
    </ShellPortal>
  );
}
