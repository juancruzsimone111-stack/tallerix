import { conPrecioDelAuto } from "@/lib/precios";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Pantalla, Tarjeta, Vacio, hoyCdmx, navParticular, pesos } from "@/components/app";
import { MiUbicacion } from "@/components/mi-ubicacion";
import { proximoDiaLibre } from "@/lib/agenda";
import { urlsFirmadas } from "@/lib/archivos";
import { db } from "@/lib/db";
import { distanciaKm, enlaceComoLlegar } from "@/lib/mapas";
import { requiereParticular } from "@/lib/sesion";

type Fila = { id: string; price: number; duration_min: number; parts_included: unknown; workshops: { specialties: string[] | null; id: string; name: string; address: string; score: number | null; tier: string; lat: number | null; lng: number | null; phone: string | null; description: string | null } };
const ORDENES = [["recomendados", "Recomendados"], ["proxima", "Fecha más próxima"], ["precio", "Menor precio"], ["cerca", "Más cerca"]] as const;
const duracion = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}` : `${m} min`);

export default async function Talleres({ searchParams }: { searchParams: Promise<{ servicio?: string; auto?: string; orden?: string; lat?: string; lng?: string; cuando?: string }> }) {
  await requiereParticular();
  const q = await searchParams;
  if (!q.servicio) redirect(`/mi/diagnostico${q.auto ? `?auto=${q.auto}` : ""}`);
  const { data: serv } = await db().from("service_catalog").select("id, name, description").eq("code", q.servicio).maybeSingle();
  if (!serv) redirect("/mi/diagnostico");

  const { data } = await db().from("workshop_services").select("id, price, duration_min, parts_included, workshops!inner(id, name, address, score, tier, status, lat, lng, phone, description, specialties)")
    .eq("catalog_id", serv.id).eq("active", true).eq("workshops.status", "activo");
  const yo: [number, number] | null = q.lat && q.lng && !Number.isNaN(+q.lat) && !Number.isNaN(+q.lng) ? [+q.lat, +q.lng] : null;
  const orden = (ORDENES.find(([k]) => k === q.orden)?.[0] ?? (yo ? "cerca" : "recomendados")) as (typeof ORDENES)[number][0];
  const hoy = hoyCdmx();
  const base = await conPrecioDelAuto((data ?? []) as unknown as Fila[], q.auto);
  const [proximos, { data: fotosRaw }] = await Promise.all([
    Promise.all(base.map((f) => proximoDiaLibre(f.id, hoy, 14))),
    db().from("workshop_photos").select("workshop_id, kind, path").in("workshop_id", base.map((f) => f.workshops.id).concat("00000000-0000-0000-0000-000000000000")).order("created_at"),
  ]);
  const firmadas = await urlsFirmadas("medios", (fotosRaw ?? []).map((p) => p.path.replace(/^medios\//, "")));
  const fotos = (id: string): string[] => (fotosRaw ?? []).filter((p) => p.workshop_id === id).map((p) => firmadas[p.path.replace(/^medios\//, "")]).filter((u): u is string => !!u);
  const clasico = q.auto ? Boolean((await db().from("vehicles").select("is_classic").eq("id", q.auto).maybeSingle()).data?.is_classic) : false;
  const esEspecialista = (f: Fila) => (f.workshops.specialties ?? []).some((x) => /cl[aá]sic|colecci|antig/i.test(x));
  const manana = new Date(new Date(`${hoy}T12:00:00-06:00`).getTime() + 86400_000).toISOString().slice(0, 10);
  const todas = base.map((f, i) => ({
    ...f, proximo: proximos[i]?.horarios[0]?.inicio ?? null,
    km: yo && f.workshops.lat && f.workshops.lng ? distanciaKm(yo, [f.workshops.lat, f.workshops.lng]) : null,
    especialista: esEspecialista(f), piezas: Array.isArray(f.parts_included) ? (f.parts_included as unknown[]).map(String).filter(Boolean) : [],
  }));
  // "Hoy": lugar libre hoy. "Mañana temprano": mañana antes de las 11:00.
  const hora = (iso: string) => Number(new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", hour: "2-digit", hourCycle: "h23" }).format(new Date(iso)));
  const filas = todas.filter((f) => q.cuando === "hoy" ? f.proximo?.slice(0, 10) === hoy : q.cuando === "manana" ? f.proximo?.slice(0, 10) === manana && hora(f.proximo) < 11 : true);
  filas.sort((a, b) => (clasico ? Number(b.especialista) - Number(a.especialista) : 0) || (
    orden === "precio" ? a.price - b.price
    : orden === "cerca" ? (a.km ?? 1e9) - (b.km ?? 1e9)
    : orden === "proxima" ? (a.proximo ?? "9").localeCompare(b.proximo ?? "9")
    : Number(b.workshops.score ?? 0) - Number(a.workshops.score ?? 0) || a.price - b.price));
  const qs = (o: string, c = q.cuando ?? "") => `/mi/talleres?${new URLSearchParams({ servicio: q.servicio!, auto: q.auto ?? "", orden: o, cuando: c, ...(yo ? { lat: q.lat!, lng: q.lng! } : {}) })}`;
  const cuando = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)).replace(/\./g, "");
  const estrellas = (s: number | null) => (s ? (Number(s) / 20).toFixed(1) : null);

  return (
    <Pantalla titulo={serv.name} sub={`${filas.length} ${filas.length === 1 ? "taller" : "talleres"} con precio y tiempo cerrados`} nav={navParticular} activo="/mi" atras={`/mi/diagnostico?auto=${q.auto ?? ""}`}>
      {serv.description && <p className="mb-4 text-[14px] text-ink-2">{serv.description}</p>}
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] font-bold">
        {ORDENES.filter(([k]) => k !== "cerca" || yo).map(([k, t]) => (
          <Link key={k} href={qs(k)} className={`rounded-full px-3 py-1.5 ${orden === k ? "bg-ind text-white" : "border border-line bg-card text-ink-2"}`}>{t}</Link>
        ))}
        {!yo && <MiUbicacion />}
      </div>
      <div className="mb-3 flex flex-wrap gap-2 text-[13px] font-bold">
        {[["", "Cualquier día"], ["hoy", "Hoy"], ["manana", "Mañana temprano"]].map(([k, t]) => (
          <Link key={k} href={qs(orden, k)} className={`rounded-full px-3 py-1.5 ${(q.cuando ?? "") === k ? "bg-ink text-card" : "border border-line bg-card text-ink-2"}`}>{t}</Link>
        ))}
      </div>
      {clasico && <p className="mb-3 rounded-xl bg-surf px-4 py-2.5 text-[13.5px] text-ink-2">Tu auto es de colección: primero ves los talleres especialistas en clásicos.</p>}
      {filas.length === 0 ? (
        <Vacio>{q.cuando ? <>No hay lugar {q.cuando === "hoy" ? "hoy" : "mañana temprano"}. <Link href={qs(orden, "")} className="font-semibold text-link">Ver otros días</Link></> : "Todavía no hay talleres con este servicio para tu auto. Te avisamos en cuanto haya uno cerca."}</Vacio>
      ) : (
        <div className="space-y-3">
          {filas.map((f, i) => {
            const fs = fotos(f.workshops.id);
            const ag = `/mi/agendar?servicio=${f.id}&auto=${q.auto ?? ""}${f.proximo ? `&fecha=${f.proximo.slice(0, 10)}` : ""}`;
            return (
              <Tarjeta key={f.id} className={i === 0 ? "border-2 border-ind" : ""}>
                <div className="flex gap-3">
                  {fs[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={fs[0]} alt="" className="h-20 w-20 shrink-0 rounded-xl border border-line object-cover" />
                  ) : <span className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-surf text-[11px] text-muted">Sin foto</span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <b className="block text-[16px] leading-tight">{f.workshops.name}</b>
                      <b className="cifra whitespace-nowrap text-[20px]">{pesos(f.price)}</b>
                    </div>
                    <span className="block truncate text-[13px] text-muted">{f.workshops.address}</span>
                    <span className="mt-0.5 flex flex-wrap gap-1.5 text-[11.5px] font-semibold">
                      <span className="rounded-full bg-surf px-2 py-0.5 text-ink-2">IVA incluido · con factura</span>
                      {f.especialista && <span className="rounded-full bg-surf px-2 py-0.5 text-ink-2">Especialista en clásicos</span>}
                    </span>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[13px] text-ink-2">
                      <span>{estrellas(f.workshops.score) ? `★ ${estrellas(f.workshops.score)}` : "Nuevo"}</span>
                      <span>{duracion(f.duration_min)}</span>
                      {f.km !== null && <span>{f.km < 1 ? `${Math.round(f.km * 1000)} m` : `${f.km.toFixed(1)} km`}</span>}
                    </div>
                  </div>
                </div>
                {f.piezas.length > 0 && <p className="mt-2 text-[13px] text-ink-2"><b>Incluye:</b> {f.piezas.join(" · ")}</p>}
                <p className="mt-2 text-[13px]">{f.proximo ? <>Próximo lugar: <b>{cuando(f.proximo)}</b></> : <span className="text-muted">Sin lugar en las próximas 2 semanas</span>}</p>
                <details className="mt-2">
                  <summary className="cursor-pointer list-none text-[14px] font-semibold text-link">Ver más del taller</summary>
                  <div className="mt-2 space-y-2 text-[14px] text-ink-2">
                    {f.workshops.description && <p>{f.workshops.description}</p>}
                    {fs.length > 1 && (
                      <div className="grid grid-cols-3 gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {fs.slice(0, 6).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="aspect-square w-full rounded-lg border border-line object-cover" /></a>)}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <a href={enlaceComoLlegar(f.workshops.lat, f.workshops.lng, f.workshops.address)} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold">📍 Ver en el mapa</a>
                      {f.workshops.phone && <a href={`tel:${f.workshops.phone}`} className="rounded-full border border-line px-3 py-1.5 text-[13px] font-semibold">Llamar</a>}
                    </div>
                    <p className="text-[12.5px] text-muted">Garantía de 90 días · pago protegido hasta que apruebes.</p>
                  </div>
                </details>
                <Link href={ag} className="mt-3 flex h-11 items-center justify-center rounded-full bg-ind text-[15px] font-semibold text-white">Elegir este taller</Link>
              </Tarjeta>
            );
          })}
        </div>
      )}
    </Pantalla>
  );
}
