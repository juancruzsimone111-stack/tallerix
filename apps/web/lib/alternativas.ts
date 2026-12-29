import { db } from "./db";
import { conPrecioDelAuto } from "./precios";
import { proximoDiaLibre } from "./agenda";
import { hoyCdmx } from "@/components/app";

/** Otros talleres activos con el mismo servicio y lugar pronto (para ofrecer al cliente cuando el taller cancela). */
export async function alternativasPara(servicioTaller: string, auto: string | null, n = 3) {
  const { data: base } = await db().from("workshop_services").select("catalog_id, workshop_id").eq("id", servicioTaller).maybeSingle();
  if (!base) return [];
  const { data } = await db().from("workshop_services").select("id, price, workshops!inner(name, status, score)")
    .eq("catalog_id", base.catalog_id).eq("active", true).neq("workshop_id", base.workshop_id).eq("workshops.status", "activo").limit(8);
  const lista = (await conPrecioDelAuto((data ?? []) as unknown as { id: string; price: number; workshops: { name: string; score: number | null } }[], auto))
    .sort((a, b) => Number(b.workshops.score ?? 0) - Number(a.workshops.score ?? 0));
  const hoy = hoyCdmx();
  const out: { href: string; nombre: string; cuando: string; precio: number }[] = [];
  for (const s of lista) {
    if (out.length >= n) break;
    const p = await proximoDiaLibre(s.id, hoy, 7);
    if (!p) continue;
    const h = new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(p.horarios[0].inicio));
    out.push({ href: `/mi/agendar?servicio=${s.id}${auto ? `&auto=${auto}` : ""}&fecha=${p.fecha}`, nombre: s.workshops.name, cuando: `Desde ${h.replace(/\./g, "")}`, precio: Number(s.price) });
  }
  return out;
}
