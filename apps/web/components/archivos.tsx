"use client";

import { useRef, useState } from "react";
import { prepararSubida } from "@/lib/subidas";

const LADO = 1600;
async function comprimir(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.type === "image/heic") return f;
  try {
    const bmp = await createImageBitmap(f);
    const k = Math.min(1, LADO / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.8));
    return blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
  } catch {
    return f;
  }
}

/**
 * Campo de archivos que sube directo a Storage antes de enviar el formulario.
 * Deja las rutas en un input con `name` (JSON). Con `requerido`, el formulario no se envía sin archivos.
 */
export function CampoArchivos({ name, bucket = "medios", carpeta, acepta = "image/*,video/*", max = 6, requerido = false, etiqueta, ayuda }: {
  name: string; bucket?: "medios" | "documentos"; carpeta: string; acepta?: string; max?: number; requerido?: boolean; etiqueta: string; ayuda?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [rutas, setRutas] = useState<string[]>([]);
  const [nombres, setNombres] = useState<string[]>([]);
  const [estado, setEstado] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function alCambiar() {
    const el = ref.current;
    if (!el?.files?.length) return;
    setError(null);
    const lista: File[] = [];
    for (const f of Array.from(el.files).slice(0, max - rutas.length)) lista.push(await comprimir(f));
    if (lista.some((f) => f.size > 50 * 1024 * 1024)) { setError("Cada archivo debe pesar menos de 50 MB."); return; }
    setEstado("Subiendo…");
    try {
      const prep = await prepararSubida(bucket, carpeta, lista.map((f) => f.type || "application/octet-stream"));
      if ("error" in prep) throw new Error(prep.error);
      const nuevas: string[] = [];
      for (let i = 0; i < lista.length; i++) {
        setEstado(`Subiendo ${i + 1} de ${lista.length}…`);
        const r = await fetch(prep.urls[i].url, { method: "PUT", headers: { "Content-Type": lista[i].type, "x-upsert": "false" }, body: lista[i] });
        if (!r.ok) throw new Error("subida");
        nuevas.push(prep.urls[i].ruta);
      }
      setRutas((r) => [...r, ...nuevas]);
      setNombres((n) => [...n, ...lista.map((f) => f.name)]);
      setEstado("");
    } catch (e) {
      setError(e instanceof Error && e.message === "tipo" ? "Ese tipo de archivo no se acepta aquí." : "No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.");
      setEstado("");
    }
    el.value = "";
  }

  return (
    <div className="mb-4">
      <span className="mb-1.5 block text-[14px] font-bold text-ink-2">{etiqueta}{requerido ? " *" : ""}</span>
      <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-lg border border-dashed border-line bg-card px-4 py-3 text-center text-[15px] font-semibold text-link">
        <input ref={ref} type="file" accept={acepta} multiple={max > 1} onChange={alCambiar} className="sr-only" disabled={rutas.length >= max} />
        {estado || (rutas.length >= max ? "Listo" : rutas.length ? "Agregar otro archivo" : "Tomar o elegir archivo")}
      </label>
      {/* Campo que el navegador valida: sin archivos no se envía si es requerido */}
      <input name={name} value={rutas.length ? JSON.stringify(rutas) : ""} onChange={() => {}} required={requerido}
        className="pointer-events-none h-0 w-full opacity-0" tabIndex={-1} aria-hidden="true" />
      {nombres.length > 0 && (
        <ul className="mt-1 space-y-1 text-[13px] text-ink-2">
          {nombres.map((n, i) => (
            <li key={i} className="flex items-center justify-between gap-2">
              <span className="truncate">✓ {n}</span>
              <button type="button" className="text-err-ink" onClick={() => { setRutas((r) => r.filter((_, j) => j !== i)); setNombres((x) => x.filter((_, j) => j !== i)); }}>Quitar</button>
            </li>
          ))}
        </ul>
      )}
      {ayuda && <span className="mt-1 block text-[13px] text-muted">{ayuda}</span>}
      {error && <span role="alert" className="mt-1 block text-[13px] font-bold text-err-ink">{error}</span>}
    </div>
  );
}
