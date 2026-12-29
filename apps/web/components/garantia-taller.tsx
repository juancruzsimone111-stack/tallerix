import { Boton, fechaHora, input } from "@/components/app";
import { db } from "@/lib/db";
import { darCitaGarantia } from "@/app/taller/actions";

/** Reclamo de garantía abierto: el taller da una cita a $0 (72 h para hacerlo). */
export async function GarantiaTaller({ cita }: { cita: string }) {
  const { data: w } = await db().from("warranties").select("status, claimed_at, claim_reason, expires_at, resolution_note").eq("booking_id", cita).maybeSingle();
  if (!w || w.status !== "reclamada") return null;
  const { data: ya } = await db().from("bookings").select("id, scheduled_at, status").eq("warranty_of", cita).neq("status", "cancelada").order("created_at", { ascending: false }).limit(1).maybeSingle();
  const limite = w.claimed_at ? new Date(new Date(w.claimed_at).getTime() + 72 * 3600_000).toISOString() : null;
  return (
    <section className="mt-4 rounded-2xl border-2 border-senal bg-card p-4">
      <p className="text-[15px] font-semibold">Reclamo de garantía</p>
      <p className="mt-1 text-[14px] text-ink-2">{w.claim_reason}</p>
      {ya ? (
        <p className="mt-2 text-[14px]">Cita de garantía: <a href={`/taller/citas/${ya.id}`} className="font-semibold text-link">{fechaHora(ya.scheduled_at)}</a> · sin costo para el cliente.</p>
      ) : (
        <form action={darCitaGarantia} className="mt-3 space-y-2">
          <input type="hidden" name="cita" value={cita} />
          <p className="text-[13px] text-muted">Dale una cita {limite ? `antes del ${fechaHora(limite)}` : "pronto"}. Si no, Tallerix la reasigna a otro taller y te descuenta el costo.</p>
          <div className="grid grid-cols-2 gap-2"><input type="date" name="fecha" required className={input} /><input type="time" name="hora" required step={1800} className={input} /></div>
          <Boton type="submit">Dar cita de garantía ($0)</Boton>
        </form>
      )}
    </section>
  );
}
