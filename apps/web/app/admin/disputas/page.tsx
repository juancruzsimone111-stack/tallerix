import { Aviso, fechaHora, pesos } from "@/components/app";
import { Panel, btn, campo } from "@/components/backoffice";
import { fotos } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { resolverDisputa } from "../actions";
import { ShellAdmin } from "../shell";

type D = { id: string; reason: string; created_at: string; booking_id: string;
  bookings: { price: number; companies: { legal_name: string } | null; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null } | null };

export default async function Disputas({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  await requiereAdminTallerix();
  const q = await searchParams;
  const { data } = await db().from("disputes")
    .select("id, reason, created_at, booking_id, bookings(price, companies(legal_name), workshops(name), workshop_services(service_catalog(name)))")
    .eq("status", "abierta").order("created_at");
  const lista = (data ?? []) as unknown as D[];
  const evidencias = await Promise.all(lista.map((d) => fotos(d.booking_id)));

  return (
    <ShellAdmin activo="/admin/disputas" titulo="Disputas" sub={`${lista.length} abiertas · el pago queda retenido hasta resolver`}>
      <Aviso error={q.e} ok={q.ok} />
      {lista.length === 0 ? <Panel><p className="py-6 text-center text-[14px] text-muted">No hay disputas abiertas.</p></Panel> : (
        <div className="space-y-4">
          {lista.map((d, i) => (
            <Panel key={d.id} titulo={`${d.bookings?.workshop_services?.service_catalog?.name} · ${pesos(d.bookings?.price ?? 0)}`}>
              <p className="text-[14px] text-muted">{d.bookings?.companies?.legal_name} vs. {d.bookings?.workshops?.name} · abierta {fechaHora(d.created_at)}</p>
              <p className="mt-2 rounded-xl bg-surf px-4 py-3 text-[15px]"><b>Motivo del cliente:</b> {d.reason}</p>
              {evidencias[i].length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {evidencias[i].map((f) => f.src
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <a key={f.id} href={f.src} target="_blank" rel="noreferrer"><img src={f.src} alt="Evidencia" className="h-24 w-24 rounded-xl border border-line object-cover" /></a>
                    : <span key={f.id} className="grid h-24 w-24 place-items-center rounded-xl border border-dashed border-line text-[12px] text-muted">Prueba</span>)}
                </div>
              )}
              <form action={resolverDisputa} className="mt-4 grid gap-2 sm:grid-cols-[180px_140px_1fr_auto]">
                <input type="hidden" name="cita" value={d.booking_id} />
                <select name="decision" className={campo}>
                  <option value="cliente">A favor del cliente (devolver todo)</option>
                  <option value="taller">A favor del taller (liberar)</option>
                  <option value="parcial">Parcial (devolver una parte)</option>
                </select>
                <input name="reembolso" type="number" min={0} step="0.01" placeholder="Monto a devolver" className={campo} />
                <input name="nota" required minLength={5} placeholder="Motivo de la decisión" className={campo} />
                <button className={btn}>Resolver</button>
              </form>
              <p className="mt-2 text-[12px] text-muted">El monto a devolver solo aplica en decisión parcial.</p>
            </Panel>
          ))}
        </div>
      )}
    </ShellAdmin>
  );
}
