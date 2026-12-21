import Link from "next/link";
import { Aviso, Estado, fechaHora, pesos } from "@/components/app";
import { Tabla, btn, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { APROBACION, ordenesEmpresa, type FiltroOrdenes } from "@/lib/ordenes";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { ShellFlota } from "../shell";

const ESTADOS = [
  ["", "Todos los estados"], ["pendiente_pago", "Por aprobar (gestor)"], ["confirmada", "Confirmada"], ["en_proceso", "En proceso"], ["terminada", "Trabajo por aprobar"],
  ["aprobada", "Aprobada"], ["en_disputa", "En disputa"], ["cancelada", "Cancelada"],
];

export default async function OrdenesFlota({ searchParams }: { searchParams: Promise<FiltroOrdenes & { e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const { e, ok, ...f } = await searchParams;
  const [filas, { data: vehiculos }, { data: centros }] = await Promise.all([
    ordenesEmpresa(empresa.id, f, 500),
    db().from("vehicles").select("id, fleet_code, brand, model").eq("company_id", empresa.id).order("fleet_code"),
    db().from("cost_centers").select("id, name").eq("company_id", empresa.id).order("name"),
  ]);
  const total = filas.filter((c) => c.status === "aprobada").reduce((s, c) => s + c.price + c.extras, 0);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
  const resumen = [["aprobacion=pendiente", "Pendientes de aprobar", filas.filter((o) => o.approval_status === "pendiente").length], ["aprobacion=aprobada", "Aprobadas", filas.filter((o) => o.approval_status === "aprobada").length], ["aprobacion=rechazada", "Rechazadas", filas.filter((o) => o.approval_status === "rechazada").length], ["estado=aprobada", "Trabajos terminados", filas.filter((o) => o.status === "aprobada").length]] as const;

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/citas" titulo="Órdenes de trabajo" sub={`${filas.length} órdenes · ${pesos(total)} en trabajos aprobados`}
      acciones={<><Link href={`/flota/citas/excel?${qs}`} className={btn2}>Exportar a Excel</Link><Link href="/flota/masivo" className={btn2}>Citas masivas</Link><Link href="/empresa/agendar" className={btn}>Pedir servicio</Link></>}>
      <Aviso error={e} ok={ok} />
      <div className="mb-4 flex flex-wrap gap-2">
        {resumen.map(([q, t, n]) => <Link key={q} href={`/flota/citas?${q}`} className="rounded-full border border-line bg-card px-3.5 py-1.5 text-[13.5px] font-semibold hover:border-ink">{t} · {n}</Link>)}
      </div>
      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <input name="b" defaultValue={f.b} placeholder="Buscar OT-…" className={campo} />
        <select name="estado" defaultValue={f.estado ?? ""} className={campo}>{ESTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="aprobacion" defaultValue={f.aprobacion ?? ""} className={campo}><option value="">Toda aprobación</option>{Object.entries(APROBACION).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="vehiculo" defaultValue={f.vehiculo ?? ""} className={campo}>
          <option value="">Todas las unidades</option>
          {(vehiculos ?? []).map((v) => <option key={v.id} value={v.id}>{v.fleet_code ? `Unidad ${v.fleet_code}` : `${v.brand} ${v.model}`}</option>)}
        </select>
        <select name="centro" defaultValue={f.centro ?? ""} className={campo}><option value="">Todos los centros</option>{(centros ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <input type="date" name="desde" defaultValue={f.desde} className={campo} aria-label="Desde" />
        <input type="date" name="hasta" defaultValue={f.hasta} className={campo} aria-label="Hasta" />
        <div className="flex gap-2"><button className={btn}>Filtrar</button><Link href="/flota/citas" className={btn2}>Limpiar</Link></div>
      </form>
      <Tabla fija columnas={["Orden", "Cita", "Unidad", "Servicio", "Taller", "Centro", "Pidió", "Aprobó", "Aprobación", "Total", "Estado", ""]} vacio={!filas.length}>
        {filas.map((c) => (
          <tr key={c.id} className="hover:bg-surf">
            <td className={`${td} cifra whitespace-nowrap`}><Link href={`/flota/citas/${c.id}`} className="font-bold text-link">{c.work_order ?? "—"}</Link></td>
            <td className={`${td} whitespace-nowrap`}>{fechaHora(c.scheduled_at)}</td>
            <td className={td}>{c.unidad}</td>
            <td className={td}>{c.servicio}</td>
            <td className={td}>{c.taller}</td>
            <td className={td}>{c.centro ?? "—"}</td>
            <td className={td}>{c.solicito ?? "—"}</td>
            <td className={td}>{c.aprobo ?? "—"}</td>
            <td className={td}>{APROBACION[c.approval_status ?? ""] ?? "—"}</td>
            <td className={`${td} cifra whitespace-nowrap`}>{pesos(c.price + c.extras)}</td>
            <td className={td}><Estado status={c.status} /></td>
            <td className={td}><Link href={`/flota/citas/${c.id}`} className="whitespace-nowrap text-[13px] font-bold text-link">Ver orden</Link></td>
          </tr>
        ))}
      </Tabla>
    </ShellFlota>
  );
}
