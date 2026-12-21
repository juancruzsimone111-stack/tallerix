import { rutasDe, tipoDeRuta, urlsFirmadas } from "./archivos";
import { db } from "./db";

export type Sujeto = "reporte" | "disputa" | "garantia" | "adicional" | "respuesta_taller" | "resena";
export type Medio = { id: string; subject: Sujeto; subject_id: string | null; author_role: string; kind: "foto" | "video"; url: string | null; created_at: string };

/** Guarda en `media` los archivos que el usuario ya subió al bucket `medios`. */
export async function guardarMedia(o: { cita: string; sujeto: Sujeto; sujetoId?: string | null; usuario: string; rol: string; valor: FormDataEntryValue | null }) {
  const rutas = rutasDe(o.valor, o.usuario);
  if (!rutas.length) return 0;
  await db().from("media").insert(rutas.map((p) => ({
    booking_id: o.cita, subject: o.sujeto, subject_id: o.sujetoId ?? null, uploaded_by: o.usuario, author_role: o.rol, kind: tipoDeRuta(p), path: `medios/${p}`,
  })));
  return rutas.length;
}

/** Fotos y videos de una cita, con enlaces temporales. */
export async function mediosDeCita(cita: string): Promise<Medio[]> {
  const { data } = await db().from("media").select("id, subject, subject_id, author_role, kind, path, created_at").eq("booking_id", cita).order("created_at");
  const lista = data ?? [];
  const mapa = await urlsFirmadas("medios", lista.map((m) => m.path.replace(/^medios\//, "")));
  return lista.map((m) => ({ ...m, url: mapa[m.path.replace(/^medios\//, "")] ?? null })) as Medio[];
}
