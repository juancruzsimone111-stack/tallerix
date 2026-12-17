"use client";

import { useState } from "react";

/** Campo VIN: al escribir los 17 caracteres busca marca, modelo y año y llena el formulario. */
export function CampoVin({ className = "" }: { className?: string }) {
  const [estado, setEstado] = useState<"" | "buscando" | "ok" | "error">("");
  const [nota, setNota] = useState("");
  async function buscar(el: HTMLInputElement) {
    const vin = el.value.trim().toUpperCase();
    if (vin.length !== 17) return;
    setEstado("buscando");
    try {
      const r = await fetch(`/api/vin?vin=${vin}`);
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      const f = el.form;
      const poner = (n: string, v: string | number | null) => { const i = f?.querySelector<HTMLInputElement>(`[name="${n}"]`); if (i && v && !i.value) i.value = String(v); };
      poner("marca", d.marca); poner("modelo", d.modelo); poner("anio", d.anio);
      setEstado("ok"); setNota(`${d.marca} ${d.modelo} ${d.anio ?? ""}`.trim());
    } catch {
      setEstado("error"); setNota("No encontramos ese VIN. Llena los datos a mano.");
    }
  }
  return (
    <label className="mb-4 block">
      <span className="mb-1.5 block text-[14px] font-semibold text-ink-2">VIN o número de serie (opcional)</span>
      <input name="vin" maxLength={17} autoCapitalize="characters" spellCheck={false} placeholder="17 caracteres, está en la tarjeta de circulación"
        onChange={(e) => e.currentTarget.value.length === 17 && buscar(e.currentTarget)}
        className={`h-12 w-full rounded-lg border border-line bg-card px-3.5 cifra text-[15px] uppercase tracking-wider text-ink outline-none focus:border-ink ${className}`} />
      <span className={`mt-1 block text-[13px] ${estado === "error" ? "text-err-ink" : "text-muted"}`}>
        {estado === "buscando" ? "Buscando datos del auto…" : estado ? nota : "Con el VIN llenamos marca, modelo y año por ti."}
      </span>
    </label>
  );
}
