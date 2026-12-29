import { fechaHora } from "@/components/app";
import { responderPropuesta } from "@/app/propuesta/actions";

/** Aviso en la cita cuando el taller propone otro horario. */
export function PropuestaHorario({ cita, propuesto, nota, volver }: { cita: string; propuesto: string | null; nota: string | null; volver: string }) {
  if (!propuesto) return null;
  return (
    <section className="mb-4 rounded-2xl border-2 border-senal bg-card p-4">
      <p className="text-[15px] font-semibold">El taller te propone otro horario</p>
      <p className="mt-1 text-[14px] text-ink-2">Nuevo horario: <b>{fechaHora(propuesto)}</b>.{nota ? ` Motivo: ${nota}.` : ""} Sin costo para ti.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[["si", "Aceptar", "bg-ink text-card"], ["no", "Mantener el mío", "border border-line"]].map(([v, t, cls]) => (
          <form key={v} action={responderPropuesta}>
            <input type="hidden" name="cita" value={cita} /><input type="hidden" name="volver" value={volver} /><input type="hidden" name="acepta" value={v} />
            <button className={`h-11 w-full rounded-full text-[15px] font-semibold ${cls}`}>{t}</button>
          </form>
        ))}
      </div>
    </section>
  );
}
