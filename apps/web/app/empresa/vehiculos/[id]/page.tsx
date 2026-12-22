import Link from "next/link";
import { notFound } from "next/navigation";
import { Pantalla, Tarjeta, Titulo, Vacio, navDe, pesos } from "@/components/app";
import { db } from "@/lib/db";
import { fechaCorta, proximaVerificacion } from "@/lib/garaje";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";

type Prox = { code: string; nombre: string; vence: string; urgencia: "vencido" | "pronto" | "al_dia"; motivo: string };

/** Detalle de una unidad de la flota: próximos servicios, verificación e historial con todas sus fechas. */
export default async function DetalleUnidad({ params }: { params: Promise<{ id: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const { id } = await params;
  const visibles = await vehiculosVisibles(empresa, u.id);
  if (visibles && !visibles.includes(id)) notFound();
  const { data: v } = await db().from("vehicles").select("id, fleet_code, brand, model, year, plate, vin, mileage_km").eq("id", id).eq("company_id", empresa.id).maybeSingle();
  if (!v) notFound();
  const [{ data: prox }, { data: hist }] = await Promise.all([
    db().rpc("proximos_servicios", { p_vehicle: v.id }),
    db().from("bookings").select("id, work_order, status, created_at, scheduled_at, checkin_at, completed_at, approved_at, price, workshops(name), workshop_services(service_catalog(name))").eq("vehicle_id", v.id).order("scheduled_at", { ascending: false }).limit(30),
  ]);
  const ver = proximaVerificacion(v.plate);
  const servicios = ((prox ?? []) as Prox[]).filter((p) => p.urgencia !== "al_dia").slice(0, 4);
  return (
    <Pantalla titulo={v.fleet_code ? `Unidad ${v.fleet_code}` : `${v.brand} ${v.model}`} sub={`${v.brand} ${v.model} ${v.year}${v.plate ? ` · ${v.plate}` : ""}${v.mileage_km ? ` · ${Number(v.mileage_km).toLocaleString("es-MX")} km` : ""}`} nav={navDe(empresa.rol)} activo="/empresa/vehiculos" atras="/empresa/vehiculos">
      <Link href={`/empresa/agendar?vehiculo=${v.id}`} className="flex h-12 items-center justify-center rounded-full bg-ind text-[16px] font-semibold text-white">Pedir servicio para esta unidad</Link>
      {(ver || servicios.length > 0) && <Titulo>Próximo</Titulo>}
      <div className="space-y-2">
        {ver && <Tarjeta><b className="text-[15px]">Verificación</b><p className="whitespace-nowrap text-[13px] text-ink-2">{fechaCorta(ver.inicio)} – {fechaCorta(ver.fin)}{ver.enCurso ? " · en curso" : ""}</p></Tarjeta>}
        {servicios.map((s) => <Tarjeta key={s.code} className={s.urgencia === "vencido" ? "border-err-b" : "border-warn-b"}><b className="text-[15px]">{s.nombre}</b><p className="text-[13px] text-ink-2">{s.motivo}</p></Tarjeta>)}
      </div>
      <Titulo>Historial</Titulo>
      {!(hist ?? []).length ? <Vacio>Sin servicios todavía.</Vacio> : (
        <div className="rounded-xl border border-line bg-card">
          {((hist ?? []) as unknown as { id: string; work_order: string | null; status: string; created_at: string; scheduled_at: string; checkin_at: string | null; completed_at: string | null; approved_at: string | null; price: number; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null }[]).map((r, i) => (
            <Link key={r.id} href={`/empresa/citas/${r.id}`} className={`block px-4 py-3 ${i ? "border-t border-line" : ""}`}>
              <span className="flex justify-between gap-3"><span><b className="block text-[14.5px]">{r.workshop_services?.service_catalog?.name}</b><span className="text-[12.5px] text-muted">{r.work_order} · {r.workshops?.name}</span></span><span className="cifra whitespace-nowrap text-[14px]">{pesos(Number(r.price))}</span></span>
              <span className="mt-2 grid grid-cols-5 gap-1 text-center">
                {([["Pedida", r.created_at], ["Cita", r.scheduled_at], ["Llegada", r.checkin_at], ["Terminada", r.completed_at], ["Aprobada", r.approved_at]] as const).map(([t, f]) => (
                  <span key={t} className="rounded-md bg-surf px-1 py-1"><span className="block text-[10.5px] uppercase tracking-wide text-muted">{t}</span><span className="block whitespace-nowrap text-[11.5px]">{f ? fechaCorta(f) : "—"}</span></span>
                ))}
              </span>
            </Link>
          ))}
        </div>
      )}
      {v.vin && <p className="mt-4 text-[12.5px] text-muted">VIN <span className="cifra">{v.vin}</span></p>}
    </Pantalla>
  );
}
