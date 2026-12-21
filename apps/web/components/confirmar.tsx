"use client";

import { useRef, type ReactNode } from "react";

/** Botón que abre una ventana de confirmación antes de enviar el formulario que lo contiene. */
export function BotonConfirmar({ children, titulo, mensaje, confirmar, variante = "peligro" }: {
  children: ReactNode; titulo: string; mensaje: ReactNode; confirmar: string; variante?: "peligro" | "primario";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const btn = variante === "peligro" ? "border-2 border-err text-err-ink bg-card" : "bg-ind text-white";
  return (
    <>
      <button type="button" onClick={(e) => { const f = e.currentTarget.form; if (f && !f.reportValidity()) return; ref.current?.showModal(); }} className={`h-12 w-full rounded-full text-[16px] font-semibold ${btn}`}>{children}</button>
      <dialog ref={ref} className="m-auto w-[min(92vw,420px)] rounded-2xl border border-line bg-card p-6 text-ink backdrop:bg-tinta/60">
        <h3 className="text-[20px] font-semibold tracking-[-0.02em]">{titulo}</h3>
        <div className="mt-2 text-[15px] text-ink-2">{mensaje}</div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => ref.current?.close()} className="h-11 rounded-full border border-line text-[15px] font-semibold">Volver</button>
          <button type="submit" className={`h-11 rounded-full text-[15px] font-semibold ${variante === "peligro" ? "bg-err text-white" : "bg-ind text-white"}`}>{confirmar}</button>
        </div>
      </dialog>
    </>
  );
}
