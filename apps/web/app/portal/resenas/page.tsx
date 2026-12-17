import { Aviso, fechaHora } from "@/components/app";
import { Kpi, Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { responderResena } from "../actions";
import { ShellPortal } from "../shell";

type R = { id: string; rating: number; comment: string | null; workshop_reply: string | null; created_at: string;
  bookings: { workshop_id: string; workshop_services: { service_catalog: { name: string } | null } | null } | null };

export default async function Resenas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const { data } = await db().from("reviews")
    .select("id, rating, comment, workshop_reply, created_at, bookings!inner(workshop_id, workshop_services(service_catalog(name)))")
    .eq("bookings.workshop_id", taller.id).order("created_at", { ascending: false }).limit(100);
  const lista = (data ?? []) as unknown as R[];
  const prom = lista.length ? (lista.reduce((s, r) => s + r.rating, 0) / lista.length).toFixed(2) : "—";
  const sinResp = lista.filter((r) => !r.workshop_reply).length;

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/resenas" titulo="Reseñas">
      <Aviso error={q.e} ok={q.ok} />
      <div className="mb-5 grid grid-cols-3 gap-3"><Kpi label="Promedio" valor={`${prom} ★`} /><Kpi label="Reseñas" valor={lista.length} /><Kpi label="Sin responder" valor={sinResp} tono={sinResp ? "warn" : "ok"} /></div>
      {lista.length === 0 ? <Panel><p className="py-6 text-center text-[14px] text-muted">Aún no tienes reseñas.</p></Panel> : (
        <div className="space-y-3">
          {lista.map((r) => (
            <Panel key={r.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-[18px] text-warn-ink">{"★".repeat(r.rating)}<span className="text-faint">{"★".repeat(5 - r.rating)}</span></b>
                <span className="text-[13px] text-muted">{r.bookings?.workshop_services?.service_catalog?.name} · {fechaHora(r.created_at)}</span>
              </div>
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
