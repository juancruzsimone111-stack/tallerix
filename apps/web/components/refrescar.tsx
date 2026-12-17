"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Refresca la pantalla cada N segundos mientras el servicio está en curso (seguimiento en vivo). */
export function Refrescar({ cada = 15 }: { cada?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, cada * 1000);
    return () => clearInterval(t);
  }, [router, cada]);
  return null;
}
