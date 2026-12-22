import Link from "next/link";
import { Estado, Pantalla, Tarjeta, Vacio, fechaHora, navDe, pesos } from "@/components/app";
import { citas } from "@/lib/citas";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { db } from "@/lib/db";

const FILTROS: [string, string, string[] | null][] = [
  ["abiertas", "Próximas y abiertas", ["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "en_disputa"]],
  ["aprobadas", "Terminadas", ["aprobada"]],
  ["canceladas", "Canceladas", ["cancelada", "no_show"]],
  ["todas", "Todas", null],
];

export default async function CitasEmpresa({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const { ver } = await searchParams;
  const f = FILTROS.find((x) => x[0] === ver) ?? FILTROS[0];
  const todas = await citas({ empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) }, { limite: 200 });
  const { data: gar } = await db().from("warranties").select("booking_id").in("booking_id", todas.map((c) => c.id).concat("00000000-0000-0000-0000-000000000000")).not("claimed_at", "is", null);
  const conGarantia = new Set((gar ?? []).map((g) => g.booking_id));
  const lista = f[2] ? todas.filter((c) => f[2]!.includes(c.status)) : todas;
  // Abiertas: primero lo que requiere acción, luego por fecha
  const prioridad = (s: string) => (s === "terminada" || s === "pendiente_pago" || s === "en_disputa" ? 0 : 1);
  if (f[0] === "abiertas") lista.sort((a, b) => prioridad(a.status) - prioridad(b.status) || a.scheduled_at.localeCompare(b.scheduled_at));
  return (
    <Pantalla titulo="Citas" sub={empresa.rol === "admin" ? "Todas las citas de tu flota" : "Las citas de tus unidades"} nav={navDe(empresa.rol)} activo="/empresa/citas">
      <nav className="mb-4 flex flex-wrap gap-2">
        {FILTROS.map(([k, t]) => (
          <Link key={k} href={`/empresa/citas?ver=${k}`} className={`rounded-full border px-3.5 py-1.5 text-[14px] font-semibold ${k === f[0] ? "border-ink bg-ind text-white" : "border-line bg-card"}`}>{t}</Link>
        ))}
      </nav>
      {lista.length === 0 ? <Vacio>{f[0] === "abiertas" ? "No tienes citas próximas ni pendientes." : "No hay citas con este filtro."}</Vacio> : (
        <div className="space-y-2">
          {lista.map((c) => (
            <Link key={c.id} href={`/empresa/citas/${c.id}`} className="block">
              <Tarjeta>
                <div className="flex items-start justify-between gap-2"><b className="text-[15px]">{c.servicio}</b><span className="flex gap-1">{conGarantia.has(c.id) && <span className="rounded-full bg-warn-l px-2 py-0.5 text-[12px] font-semibold text-warn-ink">Garantía</span>}{c.approval_status === "pendiente" ? <span className="rounded-full bg-warn-l px-2 py-0.5 text-[12px] font-semibold text-warn-ink">Espera gestor</span> : <Estado status={c.status} />}</span></div>
                <p className="mt-1 text-[14px] text-ink-2">{c.work_order ? <span className="cifra">{c.work_order} · </span> : null}{fechaHora(c.scheduled_at)} · {c.taller}</p>
                <p className="text-[13px] text-muted">{c.vehiculo} · {pesos(c.price)}</p>
              </Tarjeta>
            </Link>
          ))}
        </div>
      )}
    </Pantalla>
  );
}
