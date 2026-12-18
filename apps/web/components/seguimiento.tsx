import { pesos } from "@/components/app";
import type { Adicional, Tarea } from "@/lib/citas";

/** Checklist del servicio en vivo (vista del cliente). */
export function Checklist({ tareas }: { tareas: Tarea[] }) {
  if (!tareas.length) return null;
  const siguiente = tareas.find((t) => !t.done_at)?.id;
  return (
    <ol className="rounded-xl border border-line bg-card">
      {tareas.map((t, i) => (
        <li key={t.id} className={`flex items-center gap-3 px-4 py-3 ${i ? "border-t border-line" : ""}`}>
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border text-[12px] ${t.done_at ? "border-ink bg-ind text-white" : t.id === siguiente ? "border-senal text-senal-ink" : "border-line text-faint"}`}>
            {t.done_at ? "✓" : i + 1}
          </span>
          <span className={`flex-1 text-[15px] ${t.done_at ? "text-ink" : t.id === siguiente ? "font-semibold text-ink" : "text-muted"}`}>{t.label}</span>
          {t.done_at && <span className="cifra text-[12px] text-muted">{new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit" }).format(new Date(t.done_at))}</span>}
        </li>
      ))}
    </ol>
  );
}

const ESTADO: Record<Adicional["status"], string> = { propuesto: "Espera tu respuesta", por_pagar: "Aprobado · falta pagar", aprobado: "Aprobado", rechazado: "Rechazado" };

/** Trabajos adicionales: el taller no puede cobrar nada que el cliente no apruebe aquí. */
export function Adicionales({ adicionales, citaId, resolver, puedeDecidir, vista = "cliente" }: {
  adicionales: Adicional[]; citaId: string; resolver?: (f: FormData) => Promise<void>; puedeDecidir: boolean; vista?: "cliente" | "taller";
}) {
  if (!adicionales.length) return null;
  return (
    <div className="space-y-2">
      {adicionales.map((a) => (
        <div key={a.id} className={`rounded-xl border bg-card p-4 ${a.status === "propuesto" ? "border-senal" : "border-line"}`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="cifra text-[11.5px] uppercase tracking-[0.08em] text-muted">Trabajo adicional · {ESTADO[a.status]}</p>
              <p className="mt-1 text-[15px] font-semibold">{a.description}</p>
            </div>
            <b className="cifra text-[18px] font-medium">{pesos(a.price)}</b>
          </div>
          {a.status === "propuesto" && puedeDecidir && resolver && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <form action={resolver}><input type="hidden" name="cita" value={citaId} /><input type="hidden" name="extra" value={a.id} /><input type="hidden" name="aprobar" value="no" /><button className="h-11 w-full rounded-full border border-line text-[15px] font-semibold">No, gracias</button></form>
              <form action={resolver}><input type="hidden" name="cita" value={citaId} /><input type="hidden" name="extra" value={a.id} /><input type="hidden" name="aprobar" value="si" /><button className="h-11 w-full rounded-full bg-ind text-[15px] font-semibold text-white">Aprobar</button></form>
            </div>
          )}
          {a.status === "propuesto" && vista === "taller" && <p className="mt-2 text-[13px] text-muted">Esperando la respuesta del cliente. No hagas este trabajo hasta que lo apruebe.</p>}
          {a.status === "por_pagar" && vista === "taller" && <p className="mt-2 text-[13px] text-muted">El cliente lo aprobó y está pagándolo.</p>}
          {a.status === "propuesto" && vista === "cliente" && !puedeDecidir && <p className="mt-2 text-[13px] text-muted">Un administrador de tu empresa debe aprobarlo.</p>}
          {a.status === "propuesto" && vista === "cliente" && <p className="mt-2 text-[12.5px] text-muted">Si no lo apruebas, el taller termina el servicio original al precio acordado.</p>}
        </div>
      ))}
    </div>
  );
}

export const ETIQUETAS: [string, string][] = [["puntual", "Puntual"], ["prolijo", "Prolijo"], ["rapido", "Rápido"], ["amable", "Amable"], ["buen_precio", "Buen precio"], ["explico_bien", "Explicó bien"]];

export function SelectorEtiquetas() {
  return (
    <fieldset className="mb-3">
      <legend className="mb-1.5 text-[14px] font-semibold text-ink-2">¿Qué destacas? (opcional)</legend>
      <div className="flex flex-wrap gap-2">
        {ETIQUETAS.map(([v, l]) => (
          <label key={v} className="cursor-pointer rounded-full border border-line bg-card px-3 py-1.5 text-[14px] has-[:checked]:border-ink has-[:checked]:bg-ind has-[:checked]:text-white">
            <input type="checkbox" name="tags" value={v} className="sr-only" />{l}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
