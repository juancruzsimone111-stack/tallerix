"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { prepararFotos, registrarFotos } from "@/app/taller/actions";

const LADO = 1600;

/** Reduce una foto a máximo 1600 px y JPEG 0.8 antes de subirla. Si el formato no se puede leer, sube el original. */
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

const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/heic"];

/** Subida directa a Storage con URLs firmadas: funciona con fotos grandes y muestra el avance. */
export function SubirFotos({ citaId, tipo = "despues" }: { citaId: string; tipo?: "antes" | "despues" }) {
  const ref = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [archivos, setArchivos] = useState<File[]>([]);
  const [estado, setEstado] = useState<"vacio" | "preparando" | "listo" | "subiendo">("vacio");
  const [avance, setAvance] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function alCambiar() {
    const el = ref.current;
    if (!el?.files?.length) return;
    setError(null);
    setEstado("preparando");
    const listos: File[] = [];
    for (const f of Array.from(el.files).slice(0, 6)) listos.push(await comprimir(f));
    const malos = listos.filter((f) => !TIPOS.includes(f.type) || f.size > 15 * 1024 * 1024);
    if (malos.length) {
      setError("Usa fotos JPG, PNG, WEBP o HEIC de menos de 15 MB.");
      setEstado("vacio");
      return;
    }
    setArchivos(listos);
    setEstado("listo");
  }

  async function subir() {
    setEstado("subiendo");
    setError(null);
    try {
      const prep = await prepararFotos(citaId, archivos.map((f) => f.type));
      if ("error" in prep) throw new Error(prep.error);
      const rutas: string[] = [];
      for (let i = 0; i < prep.urls.length; i++) {
        setAvance(`Subiendo ${i + 1} de ${prep.urls.length}…`);
        const r = await fetch(prep.urls[i].url, { method: "PUT", headers: { "Content-Type": archivos[i].type, "x-upsert": "false" }, body: archivos[i] });
        if (!r.ok) throw new Error("subida");
        rutas.push(prep.urls[i].ruta);
      }
      setAvance("Guardando…");
      const res = await registrarFotos(citaId, rutas, tipo);
      if ("error" in res) throw new Error(res.error);
      setArchivos([]);
      if (ref.current) ref.current.value = "";
      setEstado("vacio");
      setAvance("");
      router.refresh();
    } catch {
      setError("No pudimos subir las fotos. Revisa tu conexión e intenta de nuevo.");
      setEstado("listo");
      setAvance("");
    }
  }

  return (
    <div>
      <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-card text-center">
        <span className="text-[16px] font-semibold">{archivos.length ? `${archivos.length} foto${archivos.length === 1 ? "" : "s"} lista${archivos.length === 1 ? "" : "s"}` : "Tomar o elegir fotos"}</span>
        <span className="text-[13px] text-muted">{estado === "preparando" ? "Preparando…" : "Del trabajo terminado · hasta 6"}</span>
        <input ref={ref} type="file" accept="image/*" multiple onChange={alCambiar} className="sr-only" />
      </label>
      {error && <p className="mt-2 text-[13px] text-err-ink">{error}</p>}
      <button type="button" onClick={subir} disabled={estado !== "listo"} className="mt-3 flex h-12 w-full items-center justify-center rounded-full bg-ind text-[16px] font-semibold text-white disabled:opacity-40">
        {estado === "subiendo" ? avance || "Subiendo…" : "Subir fotos"}
      </button>
    </div>
  );
}
