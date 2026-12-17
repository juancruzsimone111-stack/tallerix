import Link from "next/link";
import { Estado, hora } from "@/components/app";
import { btn2 } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "../shell";

const DIAS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
const TZ = "America/Mexico_City";
const dia = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

type F = { id: string; status: string; scheduled_at: string; workshop_services: { service_catalog: { name: string } | null } | null; vehicles: { fleet_code: string | null; brand: string; model: string } | null };

export default async function Agenda({ searchParams }: { searchParams: Promise<{ semana?: string }> }) {
  const { u, taller } = await requiereTaller();
  const { semana } = await searchParams;
  const base = semana && /^\d{4}-\d{2}-\d{2}$/.test(semana) ? new Date(`${semana}T12:00:00-06:00`) : new Date();
  const hoyLocal = new Date(`${dia(base)}T12:00:00-06:00`);
  const lunes = new Date(hoyLocal.getTime() - ((hoyLocal.getUTCDay() + 6) % 7) * 864e5);
  const dias = Array.from({ length: 7 }, (_, i) => new Date(lunes.getTime() + i * 864e5));
  const { data } = await db().from("bookings")
    .select("id, status, scheduled_at, workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model)")
    .eq("workshop_id", taller.id).neq("status", "cancelada")
    .gte("scheduled_at", `${dia(dias[0])}T00:00:00-06:00`).lte("scheduled_at", `${dia(dias[6])}T23:59:59-06:00`).order("scheduled_at");
  const citas = (data ?? []) as unknown as F[];
  const mover = (n: number) => dia(new Date(lunes.getTime() + n * 7 * 864e5));
  const hoy = dia(new Date());

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/agenda" titulo="Agenda" sub={`Semana del ${dia(dias[0])} al ${dia(dias[6])} · ${citas.length} citas`}
      acciones={<><Link href={`/portal/agenda?semana=${mover(-1)}`} className={btn2}>← Anterior</Link><Link href="/portal/agenda" className={btn2}>Hoy</Link><Link href={`/portal/agenda?semana=${mover(1)}`} className={btn2}>Siguiente →</Link></>}>
      <div className="grid gap-3 md:grid-cols-7">
        {dias.map((d) => {
          const k = dia(d);
          const delDia = citas.filter((c) => dia(new Date(c.scheduled_at)) === k);
          return (
            <section key={k} className={`min-h-40 rounded-2xl border bg-card p-3 ${k === hoy ? "border-ind" : "border-line"}`}>
              <h2 className={`mb-2 text-[13px] font-bold uppercase ${k === hoy ? "text-link" : "text-muted"}`}>{DIAS[d.getUTCDay()]} {k.slice(8)}</h2>
              {delDia.length === 0 ? <p className="text-[13px] text-faint">Libre</p> : (
                <ul className="space-y-2">
                  {delDia.map((c) => (
                    <li key={c.id}>
                      <Link href={`/taller/citas/${c.id}`} className="block rounded-xl bg-surf p-2 text-[13px] hover:bg-ind-l">
                        <b className="block text-ind-d">{hora(c.scheduled_at)}</b>
                        <span className="block truncate">{c.workshop_services?.service_catalog?.name}</span>
                        <span className="block truncate text-muted">{c.vehicles?.fleet_code ? `Unidad ${c.vehicles.fleet_code}` : `${c.vehicles?.brand ?? ""} ${c.vehicles?.model ?? ""}`}</span>
                        <span className="mt-1 block"><Estado status={c.status} /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </ShellPortal>
  );
}
