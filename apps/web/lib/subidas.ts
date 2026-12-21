"use server";

import { db } from "./db";
import { requiereUsuario } from "./sesion";

const BUCKETS = { medios: ["image/jpeg", "image/png", "image/webp", "image/heic", "video/mp4", "video/quicktime", "video/webm"], documentos: ["application/pdf", "image/jpeg", "image/png"] } as const;
type Bucket = keyof typeof BUCKETS;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "application/pdf": "pdf" };

/** URLs firmadas para subir archivos directo a Storage. Todo queda bajo la carpeta del usuario. */
export async function prepararSubida(bucket: Bucket, carpeta: string, tipos: string[]) {
  const u = await requiereUsuario();
  if (!(bucket in BUCKETS) || !tipos.length || tipos.length > 8) return { error: "datos" as const };
  if (tipos.some((t) => !(BUCKETS[bucket] as readonly string[]).includes(t))) return { error: "tipo" as const };
  const limpia = carpeta.replace(/[^a-z0-9_-]/gi, "").slice(0, 40) || "general";
  const urls: { ruta: string; url: string }[] = [];
  for (const t of tipos) {
    const ruta = `${u.id}/${limpia}/${crypto.randomUUID()}.${EXT[t] ?? "bin"}`;
    const { data, error } = await db().storage.from(bucket).createSignedUploadUrl(ruta);
    if (error || !data) return { error: "subida" as const };
    urls.push({ ruta, url: data.signedUrl });
  }
  return { urls };
}
