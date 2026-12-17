import Link from "next/link";
import { Aviso, pesos } from "@/components/app";
import { Barras, Kpi, Panel, SelectorPeriodo, btn, btn2, periodo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { ShellFlota } from "./shell";

type Tablero = {
  gasto: number; servicios: number; ticket_promedio: number; ahorro_vs_mercado: number; vehiculos_atendidos: number;
  citas_activas: number; por_aprobar: number; disputas: number; canceladas: number; penalizaciones: number;
  por_categoria: { nombre: string; monto: number }[]; por_centro: { nombre: string; monto: number }[];
  por_mes: { mes: string; monto: number }[]; top_vehiculos: { vehiculo: string; monto: number; servicios: number }[];
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function TableroFlota({ searchParams }: { searchParams: Promise<{ p?: string; e?: string; bienvenida?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const { p, e, bienvenida } = await searchParams;
  const per = periodo(p);
  const [{ data: t }, { data: w }, { count: flota }] = await Promise.all([
    db().rpc("tablero_empresa", { p_company: empresa.id, p_desde: per.desde, p_hasta: per.hasta }),
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
    db().from("vehicles").select("id", { count: "exact", head: true }).eq("company_id", empresa.id).is("archived_at", null),
  ]);
  const k = t as Tablero;
  const disponible = Number(w?.balance ?? 0) - Number(w?.frozen ?? 0);

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota" titulo="Tablero" sub={`${per.nombre} · ${per.desde} a ${per.hasta}`}
      acciones={<><SelectorPeriodo actual={per.clave} base="/flota" /><Link href="/empresa/agendar" className={btn}>Agendar servicio</Link></>}>
      <Aviso error={e} />
      {bienvenida && (
        <div className="mb-5 rounded-2xl border-2 border-ind bg-ind-l px-5 py-4 text-ind-d">
          <b>¡Bienvenido a Tallerix!</b> Para empezar: 1) <a href="/flota/vehiculos" className="font-bold text-link underline">agrega tus vehículos</a>, 2) <a href="/flota/cuenta" className="font-bold text-link underline">carga saldo</a> y 3) <a href="/empresa/agendar" className="font-bold text-link underline">agenda tu primer servicio</a>.
        </div>
      )}
      {k.por_aprobar > 0 && (
        <Link href="/flota/citas?estado=terminada" className="mb-5 block rounded-2xl border-2 border-warn-b bg-warn-l px-5 py-4 text-warn-ink">
          <b>{k.por_aprobar} servicio{k.por_aprobar > 1 ? "s" : ""} por aprobar.</b> Revisa las fotos: si no respondes en 24 h, el pago se libera solo.
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Gasto del periodo" valor={pesos(k.gasto)} nota={`${k.servicios} servicios aprobados`} />
        <Kpi label="Ticket promedio" valor={pesos(k.ticket_promedio)} />
        <Kpi label="Ahorro vs. precio máximo" valor={pesos(k.ahorro_vs_mercado)} tono="ok" nota="Frente al tope del rango de mercado" />
        <Kpi label="Saldo disponible" valor={pesos(disponible)} nota={<Link href="/flota/cuenta" className="font-bold text-link">Cargar saldo</Link>} tono={disponible < 2000 ? "warn" : undefined} />
        <Kpi label="Vehículos atendidos" valor={`${k.vehiculos_atendidos} / ${flota ?? 0}`} nota="De la flota activa" />
        <Kpi label="Citas activas" valor={k.citas_activas} />
        <Kpi label="Disputas abiertas" valor={k.disputas} tono={k.disputas ? "err" : undefined} />
        <Kpi label="Penalizaciones" valor={pesos(k.penalizaciones)} nota={`${k.canceladas} canceladas`} tono={k.penalizaciones ? "warn" : undefined} />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel titulo="Gasto por mes">
          <Barras datos={k.por_mes.map((m) => ({ nombre: `${MESES[Number(m.mes.slice(5)) - 1]} ${m.mes.slice(0, 4)}`, valor: Number(m.monto) }))} formato={pesos} />
        </Panel>
        <Panel titulo="Gasto por categoría">
          <Barras datos={k.por_categoria.map((c) => ({ nombre: c.nombre, valor: Number(c.monto) }))} formato={pesos} />
        </Panel>
        <Panel titulo="Gasto por centro de costo" acciones={<Link href="/flota/centros" className="text-[13px] font-bold text-link">Administrar</Link>}>
          <Barras datos={k.por_centro.map((c) => ({ nombre: c.nombre, valor: Number(c.monto) }))} formato={pesos} />
        </Panel>
        <Panel titulo="Vehículos con más gasto" acciones={<Link href="/flota/vehiculos" className="text-[13px] font-bold text-link">Ver flota</Link>}>
          <Barras datos={k.top_vehiculos.map((v) => ({ nombre: `${v.vehiculo} · ${v.servicios} serv.`, valor: Number(v.monto) }))} formato={pesos} />
        </Panel>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/flota/citas/csv?desde=${per.desde}&hasta=${per.hasta}`} className={btn2}>Descargar citas del periodo (CSV)</Link>
      </div>
    </ShellFlota>
  );
}
