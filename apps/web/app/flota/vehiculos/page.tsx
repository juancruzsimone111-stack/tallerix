import Link from "next/link";
import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { archivarVehiculo, cargaMasivaVehiculos, guardarVehiculo } from "../actions";
import { fechaCorta, proximaVerificacion } from "@/lib/garaje";
import { ShellFlota } from "../shell";

type V = { id: string; fleet_code: string | null; brand: string; model: string; year: number; plate: string | null; vin: string | null; mileage_km: number | null;
  cost_center_id: string | null; driver_profile_id: string | null; archived_at: string | null };

export default async function VehiculosFlota({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; editar?: string; archivados?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: vs }, { data: centros }, { data: miembros }] = await Promise.all([
    db().from("vehicles").select("id, fleet_code, brand, model, year, plate, vin, mileage_km, cost_center_id, driver_profile_id, archived_at").eq("company_id", empresa.id).order("fleet_code"),
    db().from("cost_centers").select("id, name").eq("company_id", empresa.id).order("name"),
    db().from("company_members").select("profile_id, member_role, profiles(full_name, email)").eq("company_id", empresa.id).eq("active", true),
  ]);
  const { data: ultimos } = await db().from("bookings").select("vehicle_id, approved_at").eq("company_id", empresa.id).eq("status", "aprobada").order("approved_at", { ascending: false }).limit(2000);
  const ultimo = new Map<string, string>();
  for (const b of ultimos ?? []) if (b.vehicle_id && !ultimo.has(b.vehicle_id)) ultimo.set(b.vehicle_id, b.approved_at);
  const lista = ((vs ?? []) as V[]).filter((v) => (q.archivados ? v.archived_at : !v.archived_at));
  const editar = (vs as V[] | null)?.find((v) => v.id === q.editar);
  type M = { profile_id: string; member_role: string; profiles: { full_name: string | null; email: string } | null };
  const personas = ((miembros ?? []) as unknown as M[]).map((m) => ({ id: m.profile_id, nombre: m.profiles?.full_name || m.profiles?.email || "" }));
  const nombreCentro = (id: string | null) => centros?.find((c) => c.id === id)?.name ?? "—";
  const nombrePersona = (id: string | null) => personas.find((p) => p.id === id)?.nombre ?? "—";

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/vehiculos" titulo="Vehículos" sub={`${lista.length} ${q.archivados ? "archivados" : "activos"}`}
      acciones={<><a href="/flota/vehiculos/plantilla" className={btn2}>Descargar plantilla Excel</a><Link href={q.archivados ? "/flota/vehiculos" : "/flota/vehiculos?archivados=1"} className={btn2}>{q.archivados ? "Ver activos" : "Ver archivados"}</Link></>}>
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Tabla fija columnas={["Unidad", "Vehículo", "Placas", "Km", "Centro", "Conductor", "Último servicio", "Verificación", ""]} vacio={!lista.length}
          mensajeVacio={<>Aún no hay vehículos. Agrégalos uno por uno a la derecha o <a href="/flota/vehiculos/plantilla" className="font-semibold text-link underline">descarga la plantilla</a> para cargarlos todos de una vez.</>}>
          {lista.map((v) => (
            <tr key={v.id} className={v.id === q.editar ? "bg-ind-l" : ""}>
              <td className={`${td} font-bold`}>{v.fleet_code ?? "—"}</td>
              <td className={td}>{v.brand} {v.model} {v.year}</td>
              <td className={td}>{v.plate ?? "—"}</td>
              <td className={td}>{v.mileage_km?.toLocaleString("es-MX") ?? "—"}</td>
              <td className={td}>{nombreCentro(v.cost_center_id)}</td>
              <td className={td}>{nombrePersona(v.driver_profile_id)}</td>
              <td className={`${td} whitespace-nowrap`}>{ultimo.get(v.id) ? fechaCorta(ultimo.get(v.id)!) : "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{(() => { const ver = proximaVerificacion(v.plate); return ver ? `${ver.enCurso ? "En curso · " : ""}${fechaCorta(ver.inicio)}` : "—"; })()}</td>
              <td className={td}>
                {!v.archived_at && (
                  <div className="flex gap-2">
                    <Link href={`/flota/vehiculos?editar=${v.id}`} className={btn2}>Editar</Link>
                    <form action={archivarVehiculo}><input type="hidden" name="id" value={v.id} /><button className={btnPeligro}>Archivar</button></form>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </Tabla>

        <Panel titulo={editar ? `Editar unidad ${editar.fleet_code ?? ""}` : "Agregar vehículo"} acciones={editar && <Link href="/flota/vehiculos" className="text-[13px] font-bold text-link">Cancelar</Link>}>
          <form action={guardarVehiculo} key={editar?.id ?? "nuevo"} className="grid grid-cols-2 gap-3">
            <input type="hidden" name="id" value={editar?.id ?? ""} />
            {([
              ["unidad", "Número de unidad", editar?.fleet_code, false], ["placas", "Placas", editar?.plate, false],
              ["marca", "Marca", editar?.brand, true], ["modelo", "Modelo", editar?.model, true],
              ["anio", "Año", editar?.year, true], ["km", "Kilometraje", editar?.mileage_km, false],
            ] as const).map(([n, l, v, req]) => (
              <label key={n} className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">{l}</span>
                <input name={n} defaultValue={v ?? ""} required={req} type={n === "anio" || n === "km" ? "number" : "text"} className={campo} /></label>
            ))}
            <label className="col-span-2 block"><span className="mb-1 block text-[13px] font-bold text-ink-2">VIN (opcional)</span>
              <input name="vin" maxLength={17} defaultValue={editar?.vin ?? ""} className={campo} /></label>
            <label className="col-span-2 block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Centro de costo</span>
              <select name="centro" defaultValue={editar?.cost_center_id ?? ""} className={campo}>
                <option value="">Sin centro</option>{(centros ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></label>
            <label className="col-span-2 block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Conductor asignado</span>
              <select name="conductor" defaultValue={editar?.driver_profile_id ?? ""} className={campo}>
                <option value="">Sin conductor</option>{personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select></label>
            <div className="col-span-2"><BotonEnvio enviando="Guardando…">{editar ? "Guardar cambios" : "Agregar vehículo"}</BotonEnvio></div>
          </form>
          <form action={cargaMasivaVehiculos} className="mt-6 border-t border-line pt-4">
            <p className="mb-2 text-[14px] font-semibold">Carga masiva</p>
            <p className="mb-2 text-[13px] text-muted">Llena la <a href="/flota/vehiculos/plantilla" className="font-semibold text-link underline">plantilla de Excel</a> y súbela. Los centros de costo y conductores se asignan por nombre y correo.</p>
            <input type="file" name="archivo" required accept=".xlsx" className="mb-2 block w-full text-[14px]" />
            <BotonEnvio enviando="Cargando…">Subir Excel</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellFlota>
  );
}
