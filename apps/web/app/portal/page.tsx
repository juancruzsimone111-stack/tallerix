import Link from "next/link";
import { Estado, hora, pesos } from "@/components/app";
import { Barras, Kpi, Panel, SelectorPeriodo, btn, periodo } from "@/components/backoffice";
import { citas } from "@/lib/citas";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { ShellPortal } from "./shell";

type T = {
  ventas: number; neto: number; comision: number; servicios: number; ticket_promedio: number; citas: number; canceladas: number;
  canceladas_taller: number; disputas: number; calificacion: number | null; resenas: number; retenido: number; deuda: number;
  top_servicios: { nombre: string; n: number; monto: number }[]; por_dia: { dia: string; monto: number }[];
};

export default async function TableroTaller({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { u, taller } = await requiereTaller();
  const per = periodo((await searchParams).p);
  const [{ data }, { data: w }, activas] = await Promise.all([
    db().rpc("tablero_taller", { p_workshop: taller.id, p_desde: per.desde, p_hasta: per.hasta }),
    db().from("workshops").select("tier, status, intro_zero_fee_until").eq("id", taller.id).single(),
    citas({ taller: taller.id }, { activas: true, limite: 100 }),
  ]);
  const k = data as T;
  const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date());
  const deHoy = activas.filter((c) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(new Date(c.scheduled_at)) === hoy);
  const tasaCancel = k.citas ? Math.round((k.canceladas_taller / k.citas) * 100) : 0;
  const TIER: Record<string, string> = { estandar: "Estándar · comisión 8%", premium: "Premium · comisión 7%", elite: "Élite · comisión 6%" };

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal" titulo="Tablero" sub={`${per.nombre} · nivel ${TIER[w?.tier ?? "estandar"]}`}
      acciones={<><SelectorPeriodo actual={per.clave} base="/portal" /><Link href="/taller" className={btn}>Recibir vehículo</Link></>}>
      {w?.status !== "activo" && (
        <div className="mb-5 rounded-2xl border-2 border-warn-b bg-warn-l px-5 py-4 text-warn-ink">
          {w?.status === "pendiente"
            ? <><b>¡Gracias por registrarte!</b> Tu taller está en revisión; te activamos en 1 a 2 días hábiles. Mientras tanto, revisa tus <a href="/portal/servicios" className="font-bold underline">precios</a> y <a href="/portal/horarios" className="font-bold underline">horarios</a>.</>
            : <>Tu taller está <b>{w?.status}</b>. Mientras no esté activo, no aparece para nuevas citas.</>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Ventas del periodo" valor={pesos(k.ventas)} nota={`${k.servicios} servicios aprobados`} />
        <Kpi label="Neto para ti" valor={pesos(k.neto)} tono="ok" nota={`Comisión Tallerix ${pesos(k.comision)}`} />
        <Kpi label="Por cobrar (retenido)" valor={pesos(k.retenido)} nota="Se libera al aprobar el cliente" />
        <Kpi label="Calificación" valor={k.calificacion ? `${k.calificacion} ★` : "—"} nota={`${k.resenas} reseñas`} />
        <Kpi label="Ticket promedio" valor={pesos(k.ticket_promedio)} />
        <Kpi label="Citas del periodo" valor={k.citas} nota={`${k.canceladas} canceladas`} />
        <Kpi label="Cancelaciones tuyas" valor={`${tasaCancel}%`} tono={tasaCancel > 5 ? "err" : tasaCancel > 2 ? "warn" : "ok"} nota="Afecta tu nivel y visibilidad" />
        <Kpi label="Descuentos pendientes" valor={pesos(k.deuda)} tono={k.deuda ? "warn" : undefined} nota={k.disputas ? `${k.disputas} disputas abiertas` : "Sin disputas"} />
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel titulo={`Hoy · ${deHoy.length} citas`} acciones={<Link href="/portal/agenda" className="text-[13px] font-bold text-link">Ver semana</Link>}>
          {deHoy.length === 0 ? <p className="py-6 text-center text-[14px] text-muted">Sin citas para hoy.</p> : (
            <ul className="divide-y divide-line">
              {deHoy.map((c) => (
                <li key={c.id}><Link href={`/taller/citas/${c.id}`} className="flex items-center gap-3 py-2.5">
                  <b className="w-14 tracking-[-0.02em] text-[17px] text-ind-d">{hora(c.scheduled_at)}</b>
                  <span className="min-w-0 flex-1 truncate text-[14px]">{c.servicio} · {c.vehiculo}</span><Estado status={c.status} />
                </Link></li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel titulo="Servicios más vendidos" acciones={<Link href="/portal/servicios" className="text-[13px] font-bold text-link">Precios</Link>}>
          <Barras datos={k.top_servicios.map((s) => ({ nombre: `${s.nombre} · ${s.n}`, valor: Number(s.monto) }))} formato={pesos} />
        </Panel>
      </div>
    </ShellPortal>
  );
}
