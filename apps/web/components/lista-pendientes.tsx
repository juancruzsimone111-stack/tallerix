import Link from "next/link";
import { fechaHora, pesos } from "./app";
import { ETIQUETA_PENDIENTE, type Pendiente } from "@/lib/pendientes";

/** Lista de pendientes del gestor: aprobar o rechazar citas aquí mismo; lo demás abre la orden. */
export function ListaPendientes({ lista, resolver, volver, disponible, cuenta, base = "/flota/citas/" }: {
  lista: Pendiente[]; resolver: (f: FormData) => Promise<void>; volver: string; disponible: number; cuenta: string; base?: string;
}) {
  if (!lista.length) return <p className="rounded-xl border border-dashed border-line bg-card px-5 py-8 text-center text-[15px] text-muted">Sin pendientes. Todo al día.</p>;
  return (
    <div className="space-y-3">
      {lista.map((p) => (
        <div key={p.id} className={`rounded-xl border bg-card p-4 ${p.tipo === "aprobacion" || p.tipo === "adicional" ? "border-senal" : "border-line"}`}>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="cifra text-[11.5px] uppercase tracking-[0.08em] text-muted">{ETIQUETA_PENDIENTE[p.tipo]}{p.ot ? ` · ${p.ot}` : ""}</p>
              <Link href={`${base}${p.cita}`} className="mt-0.5 block text-[16px] font-semibold hover:underline">{p.titulo}</Link>
              <p className="text-[13.5px] text-ink-2">{p.detalle}</p>
              <p className="text-[12.5px] text-muted">{fechaHora(p.fecha)}</p>
            </div>
            {p.monto !== null && <b className="cifra text-[18px]">{pesos(p.monto)}</b>}
          </div>
          {p.tipo === "aprobacion" && (
            <div className="mt-3">
              {p.monto !== null && p.monto > disponible && (
                <p className="mb-2 rounded-lg bg-err-l px-3 py-2 text-[13px] text-err-ink">El saldo disponible ({pesos(disponible)}) no alcanza. <Link href={cuenta} className="font-semibold underline">Cargar saldo o registrar tarjeta</Link>.</p>
              )}
              <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                <form action={resolver} className="contents">
                  <input type="hidden" name="cita" value={p.cita} /><input type="hidden" name="volver" value={volver} />
                  <input name="nota" placeholder="Nota (obligatoria si rechazas)" maxLength={300} className="h-10 rounded-full border border-line bg-surf px-4 text-[14px]" />
                  <button name="decision" value="rechazar" className="h-10 rounded-full border border-line px-4 text-[14px] font-semibold">Rechazar</button>
                  <button name="decision" value="aprobar" disabled={p.monto !== null && p.monto > disponible} className="h-10 rounded-full bg-ind px-5 text-[14px] font-semibold text-white disabled:opacity-40">Aprobar</button>
                </form>
              </div>
            </div>
          )}
          {p.tipo !== "aprobacion" && <Link href={`${base}${p.cita}`} className="mt-2 inline-block text-[14px] font-semibold text-link">Abrir orden →</Link>}
        </div>
      ))}
    </div>
  );
}
