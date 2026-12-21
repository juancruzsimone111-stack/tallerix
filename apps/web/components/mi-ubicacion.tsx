"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

/** Pide la ubicación del teléfono (solo si la persona acepta) y la pone en la URL para calcular distancias. */
export function MiUbicacion() {
  const router = useRouter();
  const ruta = usePathname();
  const q = useSearchParams();
  const [estado, setEstado] = useState("");
  const activa = q.get("lat") && q.get("lng");
  function pedir() {
    if (!navigator.geolocation) { setEstado("Tu navegador no comparte ubicación."); return; }
    setEstado("Buscando…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const n = new URLSearchParams(q.toString());
        n.set("lat", p.coords.latitude.toFixed(4)); n.set("lng", p.coords.longitude.toFixed(4));
        router.replace(`${ruta}?${n}`); setEstado("");
      },
      () => setEstado("No pudimos obtener tu ubicación."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={pedir} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${activa ? "bg-ind text-white" : "border border-line bg-card text-ink-2"}`}>
        📍 {activa ? "Cerca de ti" : "Usar mi ubicación"}
      </button>
      {estado && <span className="text-[12px] text-muted">{estado}</span>}
    </span>
  );
}
