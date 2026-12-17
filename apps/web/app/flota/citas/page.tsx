import Link from "next/link";
import { Estado, fechaHora, pesos } from "@/components/app";
import { Tabla, btn, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { ShellFlota } from "../shell";

const ESTADOS = [
  ["", "Todos los estados"], ["confirmada", "Confirmada"], ["en_proceso", "En proceso"], ["terminada", "Por aprobar"],
  ["aprobada", "Aprobada"], ["en_disputa", "En disputa"], ["cancelada", "Cancelada"],
];

type Fila = {
  id: string; status: string; scheduled_at: string; price: number; qr_code: string;
  workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null;
  vehicles: { fleet_code: string | null; brand: string; model: string } | null; cost_centers: { name: string } | null;
};

export default async function CitasFlota({ searchParams }: { searchParams: Promise<{ estado?: string; vehiculo?: string; desde?: string; hasta?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const f = await searchParams;
  let q = db().from("bookings")
    .select("id, status, scheduled_at, price, qr_code, workshops(name), workshop_services(service_catalog(name)), vehicles(fleet_code, brand, model), cost_centers(name)")
    .eq("company_id", empresa.id).order("scheduled_at", { ascending: false }).limit(300);
  if (f.estado) q = q.eq("status", f.estado);
  if (f.vehiculo) q = q.eq("vehicle_id", f.vehiculo);
  if (f.desde) q = q.gte("scheduled_at", `${f.desde}T00:00:00-06:00`);
  if (f.hasta) q = q.lte("scheduled_at", `${f.hasta}T23:59:59-06:00`);
  const [{ data }, { data: vehiculos }] = await Promise.all([
    q, db().from("vehicles").select("id, fleet_code, brand, model").eq("company_id", empresa.id).order("fleet_code"),
  ]);
  const filas = (data ?? []) as unknown as Fila[];
  const total = filas.filter((c) => c.status === "aprobada").reduce((s, c) => s + Number(c.price), 0);
  const csv = `/flota/citas/csv?${new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][])}`;

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/citas" titulo="Citas" sub={`${filas.length} citas · ${pesos(total)} en servicios aprobados`}
      acciones={<><Link href={csv} className={btn2}>Descargar CSV</Link><Link href="/empresa/agendar" className={btn}>Agendar servicio</Link></>}>
      <form className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <select name="estado" defaultValue={f.estado ?? ""} className={campo}>{ESTADOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select name="vehiculo" defaultValue={f.vehiculo ?? ""} className={campo}>
          <option value="">Todos los vehículos</option>
          {(vehiculos ?? []).map((v) => <option key={v.id} value={v.id}>{v.fleet_code ? `Unidad ${v.fleet_code}` : `${v.brand} ${v.model}`}</option>)}
        </select>
        <input type="date" name="desde" defaultValue={f.desde} className={campo} aria-label="Desde" />
        <input type="date" name="hasta" defaultValue={f.hasta} className={campo} aria-label="Hasta" />
        <div className="flex gap-2"><button className={btn}>Filtrar</button><Link href="/flota/citas" className={btn2}>Limpiar</Link></div>
      </form>
      <Tabla columnas={["Fecha", "Vehículo", "Servicio", "Taller", "Centro", "Monto", "Estado"]} vacio={!filas.length}>
        {filas.map((c) => (
          <tr key={c.id} className="hover:bg-surf">
            <td className={td}><Link href={`/empresa/citas/${c.id}`} className="font-bold text-link">{fechaHora(c.scheduled_at)}</Link></td>
            <td className={td}>{c.vehicles ? (c.vehicles.fleet_code ? `Unidad ${c.vehicles.fleet_code}` : `${c.vehicles.brand} ${c.vehicles.model}`) : "—"}</td>
            <td className={td}>{c.workshop_services?.service_catalog?.name}</td>
            <td className={td}>{c.workshops?.name}</td>
            <td className={td}>{c.cost_centers?.name ?? "—"}</td>
            <td className={td}>{pesos(c.price)}</td>
            <td className={td}><Estado status={c.status} /></td>
          </tr>
        ))}
      </Tabla>
    </ShellFlota>
  );
}
