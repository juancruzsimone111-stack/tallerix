"use client";

import { useEffect, useState } from "react";
import { Icon } from "./ui";

export type Escena = { icono: string; titulo: string; texto: string; pantalla: string[] };

/** Recorrido animado: avanza solo cada 4 s, se puede pausar y saltar a cualquier escena. */
export function Recorrido({ escenas }: { escenas: Escena[] }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  useEffect(() => {
    if (pausa) return;
    const t = setTimeout(() => setI((x) => (x + 1) % escenas.length), 4000);
    return () => clearTimeout(t);
  }, [i, pausa, escenas.length]);
  const e = escenas[i];
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-card">
      <div className="grid gap-6 p-6 sm:grid-cols-[1fr_220px] sm:items-center">
        <div key={i} className="animate-[aparecer_.5s_ease-out]">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-senal text-white"><Icon name={e.icono} size={28} /></span>
          <p className="cifra mt-4 text-[12px] uppercase tracking-[0.08em] text-muted">Paso {i + 1} de {escenas.length}</p>
          <h3 className="mt-1 text-[22px] font-semibold tracking-[-0.02em]">{e.titulo}</h3>
          <p className="mt-1 text-[15px] text-ink-2">{e.texto}</p>
        </div>
        {/* Teléfono dibujado */}
        <div className="mx-auto w-[200px] rounded-[28px] border-[6px] border-tinta bg-surf p-3 shadow-lg">
          <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />
          <div key={`p${i}`} className="space-y-2 animate-[aparecer_.6s_ease-out]">
            {e.pantalla.map((l, k) => (
              <div key={k} className={`rounded-lg px-3 py-2 text-[12px] ${k === e.pantalla.length - 1 ? "bg-ind text-center font-semibold text-white" : "border border-line bg-card"}`} style={{ animationDelay: `${k * 120}ms` }}>{l}</div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-6 py-3">
        <button onClick={() => setPausa((p) => !p)} className="h-9 rounded-full border border-line px-4 text-[13px] font-semibold">{pausa ? "▶ Reproducir" : "❚❚ Pausar"}</button>
        <div className="flex flex-1 gap-1">
          {escenas.map((_, k) => (
            <button key={k} aria-label={`Ir al paso ${k + 1}`} onClick={() => setI(k)} className={`h-1.5 flex-1 rounded-full ${k <= i ? "bg-senal" : "bg-line"}`} />
          ))}
        </div>
      </div>
    </div>
  );
}
