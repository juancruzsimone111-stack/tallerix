import { Panel } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

const FACTORES: [string, string, number, string][] = [
  ["puntualidad", "Puntualidad", 25, "Entregas el auto en el tiempo que prometiste (15 min de tolerancia). Si el cliente llega tarde, no te afecta."],
  ["evidencia", "Evidencia", 20, "Fotos claras del trabajo terminado en cada servicio."],
  ["calificacion", "Calificación", 20, "Promedio de estrellas de tus clientes."],
  ["sin_disputas", "Sin disputas", 15, "Servicios que el cliente aprobó sin abrir disputa."],
  ["garantias", "Sin reclamos de garantía", 10, "Trabajos que no volvieron dentro de los 90 días."],
  ["respuesta_resenas", "Respuesta a reseñas", 5, "Contestas las reseñas de 3 estrellas o menos."],
  ["volumen", "Volumen", 5, "Servicios hechos en Tallerix (llega al máximo con 50)."],
];
const NIVEL = (s: number) => (s >= 90 ? ["Élite", "6%"] : s >= 70 ? ["Premium", "7%"] : ["Estándar", "8%"]);
const CONSEJO: Record<string, string> = {
  puntualidad: "Cumple el tiempo prometido: escanea el QR al recibir el auto y marca «listo» al terminar.",
  evidencia: "Sube 3 o más fotos nítidas (antes y después) y un video corto si cambiaste piezas.",
  calificacion: "Explica al cliente qué hiciste y entrega el auto limpio.",
  sin_disputas: "Responde rápido cualquier reporte con tu versión y fotos.",
  garantias: "Revisa el trabajo con una prueba de manejo antes de marcarlo terminado.",
  respuesta_resenas: "Contesta las reseñas de 3 estrellas o menos con amabilidad.",
  volumen: "Activa más servicios y horarios para recibir más citas.",
};
const km = (a: [number, number], b: [number, number]) => { const r = (x: number) => (x * Math.PI) / 180; const h = Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

export default async function Score() {
  const { u, taller } = await requiereTaller();
  const [{ data: w }, { data: hist }, { data: todos }, { count: abiertas }] = await Promise.all([
    db().from("workshops").select("score, tier, lat, lng").eq("id", taller.id).single(),
    db().from("workshop_scores").select("score, components, calculated_at").eq("workshop_id", taller.id).order("calculated_at", { ascending: false }).limit(400),
    db().from("workshops").select("id, score, lat, lng").eq("status", "activo"),
    db().from("disputes").select("id, bookings!inner(workshop_id)", { count: "exact", head: true }).eq("status", "abierta").eq("bookings.workshop_id", taller.id),
  ]);
  // Posición en tu zona (10 km), sin mostrar nombres de otros talleres
  const yo: [number, number] | null = w?.lat && w?.lng ? [w.lat, w.lng] : null;
  const zona = (todos ?? []).filter((t) => !yo || (t.lat && t.lng && km(yo, [t.lat, t.lng]) <= 10)).sort((a, b) => Number(b.score ?? 0) - Number(a.score ?? 0));
  const lugar = zona.findIndex((t) => t.id === taller.id) + 1;
  // Historial: un punto por día (último cálculo del día)
  const porDia = new Map<string, number>();
  for (const h of hist ?? []) { const d = h.calculated_at.slice(0, 10); if (!porDia.has(d)) porDia.set(d, Number(h.score)); }
  const serie = [...porDia.entries()].slice(0, 30).reverse();
  const score = Number(w?.score ?? 0);
  const c = (hist?.[0]?.components ?? {}) as Record<string, number>;
  const [nivel, com] = NIVEL(score);
  const sig = score < 70 ? 70 : score < 90 ? 90 : null;

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/score" titulo="Puntuación y ranking" sub="De 0 a 5, se recalcula cada hora. Define tu lugar en la búsqueda y tu comisión.">
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Panel titulo="Tu score">
          <p className="cifra text-[64px] font-medium leading-none">{(score / 20).toFixed(1)}<span className="text-[20px] text-muted"> / 5</span></p>
          <p className="mt-1 text-[22px] text-senal" aria-hidden>{"★".repeat(Math.round(score / 20))}<span className="text-line">{"★".repeat(5 - Math.round(score / 20))}</span></p>
          <p className="mt-3 text-[15px]">Nivel <b>{nivel}</b> · comisión <span className="cifra">{com}</span></p>
          {sig && <p className="mt-2 text-[14px] text-muted">Te faltan <b className="cifra text-ink">{((sig - score) / 20).toFixed(2)}</b> puntos para el siguiente nivel ({(sig / 20).toFixed(1)}).</p>}
          {lugar > 0 && <p className="mt-3 rounded-xl bg-surf px-3 py-2 text-[14px]">Estás en el lugar <b className="cifra">{lugar}</b> de <b className="cifra">{zona.length}</b> talleres {yo ? "a 10 km a la redonda" : "de Tallerix"}.</p>}
          <p className="mt-4 text-[13px] text-muted">Con pocos servicios, el score parte de 80 y se va ajustando con tus resultados reales.{c.servicios != null ? ` Servicios contados: ${c.servicios}.` : ""}</p>
        </Panel>
        <Panel titulo="Cómo se calcula">
          <div className="space-y-4">
            {FACTORES.map(([k, nombre, peso, ayuda]) => {
              const v = k === "sin_disputas" && abiertas ? Math.min(Math.max(0, Math.min(1, Number(c[k] ?? 0))), 0.99) : Math.max(0, Math.min(1, Number(c[k] ?? 0)));
              return (
                <div key={k}>
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="text-[14.5px]">{nombre} <span className="cifra text-[12px] font-normal text-muted">peso {peso}%</span></b>
                    <span className="cifra text-[14px]">{Math.round(v * 100)}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-line"><div className={`h-1.5 rounded-full ${v < 0.6 ? "bg-senal" : "bg-ind"}`} style={{ width: `${v * 100}%` }} /></div>
                  <p className="mt-1 text-[12.5px] text-muted">{ayuda}{k === "sin_disputas" && abiertas ? ` Tienes ${abiertas} disputa${abiertas > 1 ? "s" : ""} abierta${abiertas > 1 ? "s" : ""}.` : ""}</p>
                  {v < 0.8 && <p className="mt-1 text-[12.5px] font-semibold text-ink">Consejo: {CONSEJO[k]}</p>}
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
      <div className="mt-4">
        <Panel titulo="Historial (últimos 30 días)">
          {serie.length < 2 ? <p className="text-[14px] text-muted">Todavía no hay suficiente historial.</p> : (
            <svg viewBox={`0 0 ${serie.length * 20} 100`} className="h-32 w-full" preserveAspectRatio="none" role="img" aria-label="Evolución de tu puntuación">
              <polyline fill="none" stroke="#0E1726" strokeWidth="2" vectorEffect="non-scaling-stroke" points={serie.map(([, v], i) => `${i * 20 + 10},${100 - v}`).join(" ")} />
            </svg>
          )}
          {serie.length >= 2 && <p className="mt-1 flex justify-between text-[12px] text-muted"><span>{serie[0][0]}</span><span>{(serie[serie.length - 1][1] / 20).toFixed(1)} / 5 hoy</span></p>}
        </Panel>
      </div>
    </ShellPortal>
  );
}
