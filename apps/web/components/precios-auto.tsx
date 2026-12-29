import { pesos } from "@/components/app";
import { campo } from "@/components/backoffice";
import { BotonEnvio } from "@/components/boton-envio";
import { guardarPiezas, guardarPrecioAuto, quitarPrecioAuto } from "@/app/portal/actions";
import { MARCAS } from "@/lib/marcas";

export type Regla = { id: string; workshop_service_id: string; brand: string; model: string | null; version: string | null; year_from: number | null; year_to: number | null; price: number | null; not_served: boolean };

const anios = (r: Regla) => (r.year_from || r.year_to ? `${r.year_from ?? "…"}–${r.year_to ?? "…"}` : "Todos");

/** Precios por marca, modelo y versión para cada servicio del taller. */
export function PreciosPorAuto({ servicios, reglas, abrir }: { servicios: { id: string; nombre: string; precio: number; piezas: string[] }[]; reglas: Regla[]; abrir?: string }) {
  return (
    <div className="space-y-2">
      <datalist id="marcas">{MARCAS.map((m) => <option key={m} value={m} />)}</datalist>
      <p className="text-[14px] text-ink-2">El precio de tu catálogo es el general. Agrega precios para marcas, modelos o versiones distintas, o marca las que no atiendes: cada cliente ve el precio de <b>su</b> auto y, si no lo atiendes, no te ve. Gana la regla más específica (versión, luego modelo, luego marca). Todos los precios son totales con IVA.</p>
      {servicios.map((s) => {
        const rs = reglas.filter((r) => r.workshop_service_id === s.id);
        return (
          <details key={s.id} open={abrir === s.id} className="rounded-xl border border-line bg-card">
            <summary className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-[15px]">
              <span><b>{s.nombre}</b> <span className="text-muted">· general {pesos(s.precio)}</span></span>
              <span className="text-[13px] font-semibold text-link">{rs.length ? `${rs.length} ${rs.length === 1 ? "precio por auto" : "precios por auto"}` : "Agregar precios por auto"}</span>
            </summary>
            <div className="border-t border-line px-4 py-3">
              {rs.length > 0 && (
                <table className="mb-3 w-full text-[14px]">
                  <thead className="text-left text-[12px] uppercase tracking-[0.06em] text-muted"><tr><th className="py-1">Marca</th><th>Modelo</th><th>Versión</th><th>Años</th><th>Precio</th><th /></tr></thead>
                  <tbody className="divide-y divide-line">
                    {rs.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 font-semibold">{r.brand}</td><td>{r.model ?? "Todos"}</td><td>{r.version ?? "Todas"}</td><td className="cifra">{anios(r)}</td>
                        <td className="cifra font-semibold">{r.not_served ? <span className="text-err-ink">No atiendo</span> : pesos(Number(r.price))}</td>
                        <td className="text-right"><form action={quitarPrecioAuto}><input type="hidden" name="id" value={r.id} /><button className="text-[13px] font-semibold text-err-ink">Quitar</button></form></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <form action={guardarPrecioAuto} className="grid gap-2 sm:grid-cols-[1.2fr_1.2fr_1fr_.7fr_.7fr_1fr_auto] sm:items-end">
                <input type="hidden" name="servicio" value={s.id} />
                <label className="text-[12px] font-bold text-ink-2">Marca *<input name="marca" required list="marcas" className={campo} placeholder="Toyota" /></label>
                <label className="text-[12px] font-bold text-ink-2">Modelo<input name="modelo" className={campo} placeholder="Todos" /></label>
                <label className="text-[12px] font-bold text-ink-2">Versión<input name="version" className={campo} placeholder="Todas" /></label>
                <label className="text-[12px] font-bold text-ink-2">Desde<input name="desde" type="number" min={1900} max={2100} className={campo} placeholder="Año" /></label>
                <label className="text-[12px] font-bold text-ink-2">Hasta<input name="hasta" type="number" min={1900} max={2100} className={campo} placeholder="Año" /></label>
                <label className="text-[12px] font-bold text-ink-2">Precio con IVA<input name="precio" inputMode="decimal" className={campo} placeholder="$" /></label>
                <div className="flex items-center gap-3 sm:flex-col sm:items-start">
                  <label className="flex items-center gap-1.5 text-[12px] font-semibold"><input type="checkbox" name="no_atiende" /> No atiendo</label>
                  <BotonEnvio enviando="…">Agregar</BotonEnvio>
                </div>
              </form>
              <form action={guardarPiezas} className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                <input type="hidden" name="servicio" value={s.id} />
                <label className="min-w-[260px] flex-1 text-[12px] font-bold text-ink-2">Piezas incluidas (marca y si son originales o genéricas; separadas por coma)
                  <input name="piezas" defaultValue={s.piezas.join(", ")} className={campo} placeholder="Balatas Brembo (originales), líquido DOT 4" /></label>
                <BotonEnvio enviando="…">Guardar piezas</BotonEnvio>
              </form>
            </div>
          </details>
        );
      })}
    </div>
  );
}
