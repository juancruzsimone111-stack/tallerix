"use client";

import { useEffect, useState } from "react";

/** Cuenta regresiva del apartado de horario mientras el cliente paga. */
export function Cuenta({ hasta }: { hasta: string }) {
  const fin = new Date(hasta).getTime();
  const [resta, setResta] = useState(() => fin - Date.now());
  useEffect(() => {
    const t = setInterval(() => setResta(fin - Date.now()), 1000);
    return () => clearInterval(t);
  }, [fin]);
  if (resta <= 0) return <p className="text-[14px] font-bold text-err-ink">Se venció el apartado. Elige otro horario.</p>;
  const m = Math.floor(resta / 60000), s = Math.floor((resta % 60000) / 1000);
  return <p className="text-[14px] font-bold text-warn-ink">Tu horario está apartado {m}:{String(s).padStart(2, "0")} min más.</p>;
}
