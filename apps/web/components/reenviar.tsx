"use client";

import { useEffect, useState } from "react";

/** Botón "Reenviar código" que se habilita cuando termina la cuenta regresiva (evita reenvíos seguidos). */
export function Reenviar({ enviadoEn, espera = 60 }: { enviadoEn: number; espera?: number }) {
  const [resta, setResta] = useState(() => Math.max(0, espera - Math.floor((Date.now() - enviadoEn) / 1000)));
  useEffect(() => {
    if (resta <= 0) return;
    const t = setTimeout(() => setResta((r) => r - 1), 1000);
    return () => clearTimeout(t);
  }, [resta]);
  return (
    <button type="submit" name="accion" value="reenviar" disabled={resta > 0}
      className="h-10 rounded-full border border-line bg-card px-4 text-[14px] font-semibold text-link disabled:text-faint">
      {resta > 0 ? `Reenviar en 0:${String(resta).padStart(2, "0")}` : "Reenviar código"}
    </button>
  );
}
