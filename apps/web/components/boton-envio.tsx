"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

/** Botón que se desactiva mientras el formulario se envía, para evitar envíos repetidos. */
export function BotonEnvio({ children, enviando = "Enviando…" }: { children: ReactNode; enviando?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-ind text-[16px] font-bold text-white disabled:opacity-60">
      {pending ? enviando : children}
    </button>
  );
}
