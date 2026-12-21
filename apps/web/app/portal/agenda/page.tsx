import Link from "next/link";
import { Estado, hora } from "@/components/app";
import { btn, btn2 } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

const TZ = "America/Mexico_City";
const iso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const largo = (k: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", ...o }).format(new Date(`${k}T12:00:00Z`)).replace(/\./g, "");
const mas = (k: string, n: number) => { const d = new Date(`${k}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
type F = { id: string; status: string; scheduled_at: string; workshop_services: { duration_min: number; service_catalog: { name: string } | null } | null; vehicles: { fleet_code: string | null; brand: string; model: string } | null };
const VISTAS = [["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"]] as const;

/** Agenda por día (desglose por hora), semana o mes. */
export default async function Agenda({ searchParams }: { searchParams: Promise<{ vista?: string; fecha?: string; semana?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const vista = (VISTAS.find(([k]) => k === q.vista)?.[0] ?? "semana") as "dia" | "semana" | "mes";
  const hoy = iso(new Date());
  const ref = (q.fecha ?? q.semana) && /^\d{4}-\d{2}-\d{2}$/.test((q.fecha ?? q.semana)!) ? (q.fecha ?? q.semana)! : hoy;
  const dow = (k: string) => new Date(`${k}T12:00:00Z`).getUTCDay();
  const lunes = mas(ref, -((dow(ref) + 6) % 7));
  const desde = vista === "dia" ? ref : vista === "semana" ? lunes : `${ref.slice(0, 7)}-01`;
  const finMes = (() => { const d = new Date(`${ref.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); })();
  const hasta = vista === "dia" ? ref : vista === "semana" ? mas(lunes, 6) : finMes;
  const [{ data }, { data: horario }, { data: cierres }] = await Promise.all([
    db().from("bookings").select("id, status, scheduled_at, workshop_services(duration_min, service_catalog(name)), vehicles(fleet_code, brand, model)")
      .eq("workshop_id", taller.id).neq("status", "cancelada").gte("scheduled_at", `${desde}T00:00:00-06:00`).lte("scheduled_at", `${hasta}T23:59:59-06:00`).order("scheduled_at"),
    db().from("schedules").select("weekday, opens, closes, parallel_slots").eq("workshop_id", taller.id),
    db().from("workshop_closures").select("fecha, motivo").eq("workshop_id", taller.id).gte("fecha", desde).lte("fecha", hasta),
  ]);
  const citas = (data ?? []) as unknown as F[];
  const delDia = (k: string) => citas.filter((c) => iso(new Date(c.scheduled_at)) === k);
  const cerrado = (k: string) => (cierres ?? []).find((c) => c.fecha === k);
  const paso = vista === "dia" ? 1 : vista === "semana" ? 7 : 0;
  const prev = vista === "mes" ? (() => { const d = new Date(`${ref.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 10); })() : mas(ref, -paso);
  const next = vista === "mes" ? (() => { const d = new Date(`${ref.slice(0, 7)}-15T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 10); })() : mas(ref, paso);
  const url = (v: string, f: string) => `/portal/agenda?vista=${v}&fecha=${f}`;
  const unidad = (c: F) => (c.vehicles?.fleet_code ? `Unidad ${c.vehicles.fleet_code}` : `${c.vehicles?.brand ?? ""} ${c.vehicles?.model ?? ""}`);
  const titulo = vista === "dia" ? largo(ref, { weekday: "long", day: "numeric", month: "long" }) : vista === "semana" ? `${largo(lunes, { day: "numeric", month: "short" })} – ${largo(mas(lunes, 6), { day: "numeric", month: "short", year: "numeric" })}` : largo(ref, { month: "long", year: "numeric" });

  const Tarjeta = ({ c }: { c: F }) => (
    <Link href={`/taller/citas/${c.id}`} className={`block rounded-lg p-2 text-[12.5px] hover:ring-1 hover:ring-ink ${c.status === "pendiente_pago" ? "border border-dashed border-line bg-card" : "bg-surf"}`}>
      <b className="cifra block">{hora(c.scheduled_at)}</b>
      <span className="block truncate">{c.workshop_services?.service_catalog?.name}</span>
      <span className="block truncate text-muted">{unidad(c)}</span>
      <span className="mt-1 block origin-left scale-90">{c.status === "pendiente_pago" ? <span className="text-[11px] text-muted">Reservado</span> : <Estado status={c.status} />}</span>
    </Link>
  );

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/agenda" titulo="Agenda" sub={`${titulo} · ${citas.length} citas`}
      acciones={<>
        <span className="inline-flex overflow-hidden rounded-full border border-line">{VISTAS.map(([k, t]) => <Link key={k} href={url(k, ref)} className={`px-4 py-2 text-[14px] font-semibold ${k === vista ? "bg-ind text-white" : "bg-card"}`}>{t}</Link>)}</span>
        <Link href={url(vista, prev)} className={btn2}>←</Link><Link href={url(vista, hoy)} className={btn}>Hoy</Link><Link href={url(vista, next)} className={btn2}>→</Link>
      </>}>
      {vista === "dia" && (() => {
        const s = (horario ?? []).find((h) => h.weekday === dow(ref));
        const abre = Number((s?.opens ?? "08:00").slice(0, 2)), cierra = Number((s?.closes ?? "19:00").slice(0, 2));
        const horas = Array.from({ length: Math.max(1, cierra - abre + 1) }, (_, i) => abre + i);
        const c = cerrado(ref);
        return c || !s ? <p className="rounded-xl border border-dashed border-line bg-card p-8 text-center text-muted">Cerrado{c?.motivo ? ` · ${c.motivo}` : ""}.</p> : (
          <div className="rounded-xl border border-line bg-card">
            <p className="border-b border-line px-4 py-2 text-[13px] text-muted">{s.parallel_slots} vehículo{s.parallel_slots > 1 ? "s" : ""} a la vez · {s.opens.slice(0, 5)} a {s.closes.slice(0, 5)}</p>
            {horas.map((h) => {
              const enHora = delDia(ref).filter((x) => Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(new Date(x.scheduled_at))) === h);
              return (
                <div key={h} className="grid grid-cols-[64px_1fr] border-b border-line last:border-0">
                  <span className="cifra px-3 py-3 text-[13px] text-muted">{String(h).padStart(2, "0")}:00</span>
                  <div className="grid gap-2 p-2 sm:grid-cols-3 lg:grid-cols-4">{enHora.map((x) => <Tarjeta key={x.id} c={x} />)}</div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {vista === "semana" && (
        <div className="grid gap-3 md:grid-cols-7">
          {Array.from({ length: 7 }, (_, i) => mas(lunes, i)).map((k) => (
            <section key={k} className={`min-h-40 rounded-2xl border bg-card p-3 ${k === hoy ? "border-ind" : "border-line"}`}>
              <Link href={url("dia", k)} title="Ver por hora" className={`mb-2 block text-[12.5px] font-semibold capitalize hover:underline ${k === hoy ? "text-ink" : "text-muted"}`}>{largo(k, { weekday: "short", day: "numeric", month: "short" })}</Link>
              {cerrado(k) ? <p className="text-[12.5px] text-muted">Cerrado</p> : delDia(k).length === 0 ? <p className="text-[12.5px] text-faint">Libre</p> : <div className="space-y-2">{delDia(k).map((c) => <Tarjeta key={c.id} c={c} />)}</div>}
            </section>
          ))}
        </div>
      )}

      {vista === "mes" && (() => {
        const inicio = mas(desde, -((dow(desde) + 6) % 7));
        const celdas = Array.from({ length: 42 }, (_, i) => mas(inicio, i)).filter((k, i) => i < 35 || k.slice(0, 7) === ref.slice(0, 7));
        return (
          <div className="grid grid-cols-7 gap-1.5">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => <span key={d} className="px-1 text-[12px] font-semibold uppercase text-muted">{d}</span>)}
            {celdas.map((k) => {
              const n = delDia(k).length;
              const otro = k.slice(0, 7) !== ref.slice(0, 7);
              return (
                <Link key={k} href={url("dia", k)} className={`min-h-20 rounded-xl border p-2 text-[12.5px] ${k === hoy ? "border-ind" : "border-line"} ${otro ? "opacity-40" : "bg-card"} hover:ring-1 hover:ring-ink`}>
                  <b className="block">{Number(k.slice(8))}</b>
                  {cerrado(k) ? <span className="text-muted">Cerrado</span> : n ? <span className="mt-1 inline-block rounded-full bg-ind px-2 py-0.5 text-[11.5px] font-semibold text-white">{n} cita{n > 1 ? "s" : ""}</span> : null}
                </Link>
              );
            })}
          </div>
        );
      })()}
      <p className="mt-3 text-[12.5px] text-muted">Toca un día para verlo por hora. “Reservado” es un horario apartado que todavía no se confirma.</p>
    </ShellPortal>
  );
}
