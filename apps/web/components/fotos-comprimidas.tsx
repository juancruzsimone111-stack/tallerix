"use client";
import { useRef, useState } from "react";

/** Reduce cada foto a 1280 px JPEG antes de enviar el formulario (cabe en el límite de envío). */
async function comprimir(f: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.75));
    return b ? new File([b], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch { return f; }
}

export function FotosComprimidas({ name = "fotos", max = 4, etiqueta }: { name?: string; max?: number; etiqueta: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const [n, setN] = useState(0);
  const [listo, setListo] = useState(true);
  async function alCambiar() {
    const el = ref.current; if (!el?.files) return;
    setListo(false);
    const dt = new DataTransfer();
    for (const f of Array.from(el.files).slice(0, max)) dt.items.add(await comprimir(f));
    el.files = dt.files; setN(dt.files.length); setListo(true);
  }
  return (
    <label className="block">
      <span className="text-[14px] font-semibold">{etiqueta}</span>
      <input ref={ref} type="file" name={name} accept="image/*" capture="environment" multiple required onChange={alCambiar}
        className="mt-1 block w-full text-[14px] file:mr-3 file:rounded-full file:border-0 file:bg-ind file:px-4 file:py-2 file:font-semibold file:text-white" />
      <span className="mt-1 block text-[12.5px] text-muted">{!listo ? "Preparando fotos…" : n ? `${n} foto${n > 1 ? "s" : ""} lista${n > 1 ? "s" : ""}` : `Hasta ${max} fotos: frente, laterales y tablero.`}</span>
    </label>
  );
}
