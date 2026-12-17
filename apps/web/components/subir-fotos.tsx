"use client";

import { useRef, useState } from "react";

const LADO = 1600;

/** Reduce una foto a máximo 1600 px y JPEG 0.8 (unos 300-500 KB) antes de subirla. */
async function comprimir(f: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, LADO / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
    return blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f;
  }
}

export function SubirFotos() {
  const ref = useRef<HTMLInputElement>(null);
  const [estado, setEstado] = useState<"vacio" | "procesando" | "listo">("vacio");
  const [n, setN] = useState(0);

  async function alCambiar() {
    const el = ref.current;
    if (!el?.files?.length) return;
    setEstado("procesando");
    const dt = new DataTransfer();
    for (const f of Array.from(el.files).slice(0, 6)) dt.items.add(await comprimir(f));
    el.files = dt.files;
    setN(dt.files.length);
    setEstado("listo");
  }

  return (
    <div>
      <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-ind-b bg-ind-l text-center text-link">
        <span className="text-[16px] font-bold">{estado === "listo" ? `${n} foto${n === 1 ? "" : "s"} lista${n === 1 ? "" : "s"}` : "Tomar o elegir fotos"}</span>
        <span className="text-[13px]">{estado === "procesando" ? "Preparando…" : "Del trabajo terminado · hasta 6"}</span>
        <input ref={ref} type="file" name="fotos" accept="image/*" multiple required onChange={alCambiar} className="sr-only" />
      </label>
      <button type="submit" disabled={estado !== "listo"} className="mt-3 flex h-12 w-full items-center justify-center rounded-xl bg-ind text-[16px] font-bold text-white disabled:opacity-50">
        Subir fotos
      </button>
    </div>
  );
}
