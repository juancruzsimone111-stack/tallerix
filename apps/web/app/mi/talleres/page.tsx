import Link from "next/link";
import { redirect } from "next/navigation";
import { Pantalla, Tarjeta, Vacio, navParticular, pesos } from "@/components/app";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";

type Fila = { id: string; price: number; duration_min: number; workshops: { id: string; name: string; address: string; score: number | null; tier: string } };

export default async function Talleres({ searchParams }: { searchParams: Promise<{ servicio?: string; auto?: string; orden?: string }> }) {
  await requiereParticular();
  const q = await searchParams;
  if (!q.servicio) redirect(`/mi/diagnostico${q.auto ? `?auto=${q.auto}` : ""}`);
  const { data: serv } = await db().from("service_catalog").select("id, name, description").eq("code", q.servicio).maybeSingle();
  if (!serv) redirect("/mi/diagnostico");

  const { data } = await db().from("workshop_services").select("id, price, duration_min, workshops!inner(id, name, address, score, tier, status)")
    .eq("catalog_id", serv.id).eq("active", true).eq("workshops.status", "activo");
  const orden = q.orden === "precio" ? "precio" : "calificacion";
  const filas = ((data ?? []) as unknown as Fila[]).sort((a, b) =>
    orden === "precio" ? a.price - b.price : Number(b.workshops.score ?? 0) - Number(a.workshops.score ?? 0) || a.price - b.price);
  const base = `/mi/talleres?servicio=${q.servicio}&auto=${q.auto ?? ""}`;

  return (
    <Pantalla titulo={serv.name} sub={`${filas.length} ${filas.length === 1 ? "taller" : "talleres"} con precio cerrado`} nav={navParticular} activo="/mi" atras={`/mi/diagnostico?auto=${q.auto ?? ""}`}>
      {serv.description && <p className="mb-4 text-[14px] text-ink-2">{serv.description}</p>}
      <div className="mb-3 flex gap-2 text-[13px] font-bold">
        {(["calificacion", "precio"] as const).map((o) => (
          <Link key={o} href={`${base}&orden=${o}`} className={`rounded-full px-3 py-1.5 ${orden === o ? "bg-ind text-white" : "border border-line bg-card text-ink-2"}`}>
            {o === "precio" ? "Menor precio" : "Recomendados"}
          </Link>
        ))}
      </div>
      {filas.length === 0 ? (
        <Vacio>Todavía no hay talleres con este servicio. Te avisamos en cuanto haya uno cerca.</Vacio>
      ) : (
        <div className="space-y-2">
          {filas.map((f, i) => (
            <Link key={f.id} href={`/mi/agendar?servicio=${f.id}&auto=${q.auto ?? ""}`} className="block">
              <Tarjeta className={i === 0 ? "border-2 border-ind" : ""}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <b className="block text-[16px]">{f.workshops.name}</b>
                    <span className="block text-[13px] text-muted">{f.workshops.address}</span>
                  </div>
                  <b className="cifra text-[22px] text-ind-d">{pesos(f.price)}</b>
                </div>
                <div className="mt-2 flex items-center gap-3 text-[13px] text-ink-2">
                  <span className="cifra rounded-full border border-line px-2 py-0.5 text-[12px]">{f.workshops.score ? `Score ${Math.round(Number(f.workshops.score))}` : "Nuevo"}</span>
                  <span>~{f.duration_min} min</span>
                  <span>Garantía 15 días</span>
                  {i === 0 && <span className="ml-auto rounded-full bg-ind-l px-2 py-0.5 font-bold text-link">{orden === "precio" ? "Mejor precio" : "Mejor calificado"}</span>}
                </div>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}
    </Pantalla>
  );
}
