import { Panel } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

const FACTORES: [string, string, number, string][] = [
  ["puntualidad", "Puntualidad", 25, "Recibes el auto a la hora de la cita (15 min de tolerancia)."],
  ["evidencia", "Evidencia", 20, "Fotos claras del trabajo terminado en cada servicio."],
  ["calificacion", "Calificación", 20, "Promedio de estrellas de tus clientes."],
  ["sin_disputas", "Sin disputas", 15, "Servicios que el cliente aprobó sin abrir disputa."],
  ["garantias", "Sin reclamos de garantía", 10, "Trabajos que no volvieron dentro de los 15 días."],
  ["respuesta_resenas", "Respuesta a reseñas", 5, "Contestas las reseñas de 3 estrellas o menos."],
  ["volumen", "Volumen", 5, "Servicios hechos en Tallerix (llega al máximo con 50)."],
];
const NIVEL = (s: number) => (s >= 90 ? ["Élite", "6%"] : s >= 70 ? ["Premium", "7%"] : ["Estándar", "8%"]);

export default async function Score() {
  const { u, taller } = await requiereTaller();
  const [{ data: w }, { data: hist }] = await Promise.all([
    db().from("workshops").select("score, tier").eq("id", taller.id).single(),
    db().from("workshop_scores").select("score, components, calculated_at").eq("workshop_id", taller.id).order("calculated_at", { ascending: false }).limit(1),
  ]);
  const score = Number(w?.score ?? 0);
  const c = (hist?.[0]?.components ?? {}) as Record<string, number>;
  const [nivel, com] = NIVEL(score);
  const sig = score < 70 ? 70 : score < 90 ? 90 : null;

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/score" titulo="Score y ranking" sub="Se recalcula cada hora. Define tu lugar en la búsqueda y tu comisión.">
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Panel titulo="Tu score">
          <p className="cifra text-[64px] font-medium leading-none">{Math.round(score)}<span className="text-[20px] text-muted">/100</span></p>
          <p className="mt-3 text-[15px]">Nivel <b>{nivel}</b> · comisión <span className="cifra">{com}</span></p>
          {sig && <p className="mt-2 text-[14px] text-muted">Te faltan <b className="cifra text-ink">{(sig - score).toFixed(1)}</b> puntos para el siguiente nivel.</p>}
          <p className="mt-4 text-[13px] text-muted">Con pocos servicios, el score parte de 80 y se va ajustando con tus resultados reales.{c.servicios != null ? ` Servicios contados: ${c.servicios}.` : ""}</p>
        </Panel>
        <Panel titulo="Cómo se calcula">
          <div className="space-y-4">
            {FACTORES.map(([k, nombre, peso, ayuda]) => {
              const v = Math.max(0, Math.min(1, Number(c[k] ?? 0)));
              return (
                <div key={k}>
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="text-[14.5px]">{nombre} <span className="cifra text-[12px] font-normal text-muted">peso {peso}%</span></b>
                    <span className="cifra text-[14px]">{Math.round(v * 100)}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-line"><div className={`h-1.5 rounded-full ${v < 0.6 ? "bg-senal" : "bg-ind"}`} style={{ width: `${v * 100}%` }} /></div>
                  <p className="mt-1 text-[12.5px] text-muted">{ayuda}</p>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </ShellPortal>
  );
}
