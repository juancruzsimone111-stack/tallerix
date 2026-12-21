"use client";

import { useRef, useState } from "react";

export type FilaServicio = { id: string; nombre: string; categoria: string; tipo: "servicio" | "repuesto"; precio: number; duracion: number; cupo: number | null; stock: number | null; activo: boolean; nivel: "barato" | "en_rango" | "caro" | null; foto: string | null };
const NIVEL = { barato: ["Debajo del mercado", 15, "bg-ind"], en_rango: ["En rango", 50, "bg-ok"], caro: ["Arriba del mercado", 85, "bg-senal"] } as const;

/** Termómetro de precio: solo la posición relativa, sin mostrar precios de otros talleres. */
export function Termometro({ nivel }: { nivel: FilaServicio["nivel"] }) {
  if (!nivel) return <span className="text-[12px] text-muted">Sin referencia</span>;
  const [t, pos, c] = NIVEL[nivel];
  return (
    <span className="block w-36">
      <span className="relative block h-2 rounded-full bg-gradient-to-r from-[#5B6472]/30 via-[#1f7a4d]/40 to-[#FF5A1F]/50">
        <span className={`absolute -top-1 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-card ${c}`} style={{ left: `${pos}%` }} />
      </span>
      <span className="mt-1 block text-[11.5px] font-semibold text-ink-2">{t}</span>
    </span>
  );
}

/** Tabla editable: los cambios se guardan solo al confirmar, con un resumen para validar. */
export function TablaServicios({ filas, guardar }: { filas: FilaServicio[]; guardar: (f: FormData) => Promise<void> }) {
  const [vals, setVals] = useState(() => Object.fromEntries(filas.map((f) => [f.id, { ...f }])));
  const dlg = useRef<HTMLDialogElement>(null);
  const cambios = filas.flatMap((f) => {
    const v = vals[f.id];
    const d: string[] = [];
    if (v.precio !== f.precio) d.push(`precio $${f.precio.toLocaleString("es-MX")} → $${Number(v.precio).toLocaleString("es-MX")}`);
    if (v.duracion !== f.duracion) d.push(`duración ${f.duracion} → ${v.duracion} min`);
    if ((v.cupo ?? null) !== (f.cupo ?? null)) d.push(`cupo diario ${f.cupo ?? "sin límite"} → ${v.cupo ?? "sin límite"}`);
    if ((v.stock ?? null) !== (f.stock ?? null)) d.push(`stock ${f.stock ?? "—"} → ${v.stock ?? "—"}`);
    if (v.activo !== f.activo) d.push(v.activo ? "se activa" : "se pausa");
    return d.length ? [{ id: f.id, nombre: f.nombre, d, v }] : [];
  });
  const set = (id: string, k: keyof FilaServicio, x: unknown) => setVals((s) => ({ ...s, [id]: { ...s[id], [k]: x } }));
  const num = (x: string) => (x === "" ? null : Number(x));
  const celda = "h-10 w-full rounded-lg border border-line bg-card px-2 text-[14px] cifra";
  return (
    <form action={guardar}>
      <input type="hidden" name="cambios" value={JSON.stringify(cambios.map((c) => ({ id: c.id, precio: Number(c.v.precio), duracion: Number(c.v.duracion), cupo: c.v.cupo, stock: c.v.stock, activo: c.v.activo })))} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-[14px]">
          <thead className="border-b border-line text-[12px] uppercase tracking-wide text-muted">
            <tr><th className="py-2 pr-3">Servicio o pieza</th><th className="pr-3">Referencia</th><th className="w-28 pr-3">Tu precio</th><th className="w-24 pr-3">Minutos</th><th className="w-24 pr-3">Cupo/día</th><th className="w-20 pr-3">Stock</th><th className="w-16">Activo</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filas.map((f) => {
              const v = vals[f.id];
              const cambiado = cambios.some((c) => c.id === f.id);
              return (
                <tr key={f.id} className={cambiado ? "bg-senal/5" : ""}>
                  <td className="py-2.5 pr-3">
                    <span className="flex items-center gap-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {f.foto ? <img src={f.foto} alt="" className="h-9 w-9 rounded-md border border-line object-cover" /> : <span className="h-9 w-9 rounded-md border border-dashed border-line" />}
                      <span><b className="block leading-tight">{f.nombre}</b><span className="text-[12px] text-muted">{f.tipo === "repuesto" ? "Pieza / repuesto" : f.categoria}</span></span>
                    </span>
                  </td>
                  <td className="pr-3"><Termometro nivel={f.nivel} /></td>
                  <td className="pr-3"><input aria-label="Precio" type="number" min={1} value={v.precio} onChange={(e) => set(f.id, "precio", Number(e.target.value))} className={celda} /></td>
                  <td className="pr-3"><input aria-label="Minutos" type="number" min={15} max={1440} step={5} value={v.duracion} disabled={f.tipo === "repuesto"} onChange={(e) => set(f.id, "duracion", Number(e.target.value))} className={celda} /></td>
                  <td className="pr-3"><input aria-label="Cupo por día" type="number" min={1} value={v.cupo ?? ""} placeholder="∞" disabled={f.tipo === "repuesto"} onChange={(e) => set(f.id, "cupo", num(e.target.value))} className={celda} /></td>
                  <td className="pr-3"><input aria-label="Stock" type="number" min={0} value={v.stock ?? ""} placeholder="—" disabled={f.tipo !== "repuesto"} onChange={(e) => set(f.id, "stock", num(e.target.value))} className={celda} /></td>
                  <td><input aria-label="Activo" type="checkbox" checked={v.activo} onChange={(e) => set(f.id, "activo", e.target.checked)} className="h-5 w-5 accent-[#0E1726]" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!cambios.length} onClick={() => dlg.current?.showModal()} className="h-11 rounded-full bg-ind px-6 text-[15px] font-semibold text-white disabled:opacity-40">
          Revisar y guardar {cambios.length ? `(${cambios.length})` : ""}
        </button>
        {cambios.length > 0 && <button type="button" onClick={() => setVals(Object.fromEntries(filas.map((f) => [f.id, { ...f }])))} className="h-11 rounded-full border border-line px-5 text-[15px] font-semibold">Descartar</button>}
        <span className="text-[13px] text-muted">Nada se publica hasta que confirmes.</span>
      </div>
      <dialog ref={dlg} className="m-auto w-[min(92vw,520px)] rounded-2xl border border-line bg-card p-6 text-ink backdrop:bg-tinta/60">
        <h3 className="text-[20px] font-semibold">Confirma tus cambios</h3>
        <p className="mt-1 text-[14px] text-muted">Así quedará lo que ven los clientes:</p>
        <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto text-[14px]">
          {cambios.map((c) => <li key={c.id} className="rounded-lg bg-surf px-3 py-2"><b>{c.nombre}</b><span className="block text-ink-2">{c.d.join(" · ")}</span></li>)}
        </ul>
        <p className="mt-3 text-[12.5px] text-muted">Las citas ya agendadas conservan su precio y duración.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => dlg.current?.close()} className="h-11 rounded-full border border-line font-semibold">Volver</button>
          <button type="submit" className="h-11 rounded-full bg-ind font-semibold text-white">Publicar cambios</button>
        </div>
      </dialog>
    </form>
  );
}
