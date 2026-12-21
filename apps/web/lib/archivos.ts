import { db } from "./db";

/** Rutas que subió este usuario (no se aceptan rutas de otros). */
export function rutasDe(valor: FormDataEntryValue | null, usuarioId: string): string[] {
  try {
    const l = JSON.parse(String(valor ?? "[]")) as unknown;
    return Array.isArray(l) ? l.filter((r): r is string => typeof r === "string" && r.startsWith(`${usuarioId}/`) && !r.includes("..")).slice(0, 12) : [];
  } catch {
    return [];
  }
}

export const tipoDeRuta = (r: string): "foto" | "video" => (/\.(mp4|mov|webm)$/i.test(r) ? "video" : "foto");

/** URLs firmadas (1 h) para mostrar archivos privados. */
export async function urlsFirmadas(bucket: "medios" | "documentos" | "evidencias", rutas: string[]) {
  if (!rutas.length) return {} as Record<string, string>;
  const { data } = await db().storage.from(bucket).createSignedUrls(rutas, 3600);
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path ?? "", d.signedUrl as string])) as Record<string, string>;
}
