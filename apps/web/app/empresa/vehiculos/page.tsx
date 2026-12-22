import Link from "next/link";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Vacio, input, navDe } from "@/components/app";
import { CampoVin } from "@/components/campo-vin";
import { Icon } from "@/components/ui";
import { db } from "@/lib/db";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { agregarVehiculo } from "../actions";

export default async function Vehiculos({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; nuevo?: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const { ok, e, nuevo } = await searchParams;
  const visibles = await vehiculosVisibles(empresa, u.id);
  const { data } = await db().from("vehicles").select("id, fleet_code, brand, model, year, plate, mileage_km").eq("company_id", empresa.id).is("archived_at", null).order("fleet_code");
  const lista = (data ?? []).filter((v) => !visibles || visibles.includes(v.id));
  return (
    <Pantalla titulo="Vehículos" sub={empresa.nombre} nav={navDe(empresa.rol)} activo="/empresa/vehiculos">
      <Aviso error={e} ok={ok ? "Agregamos el vehículo." : undefined} />
      {lista.length === 0 ? (
        <Vacio>Todavía no hay vehículos.</Vacio>
      ) : (
        <div className="space-y-2">
          {lista.map((v) => (
            <Tarjeta key={v.id}>
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-ink"><Icon name="car" /></span>
                <span>
                  <b className="block text-[15px]">{v.fleet_code ? `Unidad ${v.fleet_code}` : `${v.brand} ${v.model}`}</b>
                  <span className="text-[13px] text-muted">{v.brand} {v.model} {v.year}{v.plate ? ` · ${v.plate}` : ""}{v.mileage_km ? ` · ${Number(v.mileage_km).toLocaleString("es-MX")} km` : ""}</span>
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link href={`/empresa/vehiculos/${v.id}`} className="flex h-10 items-center justify-center rounded-full border border-ink text-[14px] font-semibold">Ver detalle</Link>
                <Link href={`/empresa/agendar?vehiculo=${v.id}`} className="flex h-10 items-center justify-center rounded-full bg-ind text-[14px] font-semibold text-white">Pedir servicio</Link>
              </div>
            </Tarjeta>
          ))}
        </div>
      )}

      {!visibles && <details open={nuevo === "1"} className="mt-6 rounded-xl border border-line bg-card">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-center text-[16px] font-semibold text-link">+ Agregar vehículo</summary>
      <form action={agregarVehiculo} className="border-t border-line p-4">
        <CampoVin />
        <div className="grid grid-cols-2 gap-x-3">
          <Campo label="Número de unidad"><input name="unidad" className={input} placeholder="0413" /></Campo>
          <Campo label="Placas"><input name="placas" className={input} placeholder="ABC-123" /></Campo>
          <Campo label="Marca"><input name="marca" required className={input} placeholder="Nissan" /></Campo>
          <Campo label="Modelo"><input name="modelo" required className={input} placeholder="NV200" /></Campo>
        </div>
        <div className="grid grid-cols-2 gap-x-3">
          <Campo label="Año"><input name="anio" type="number" required min={1980} max={new Date().getFullYear() + 1} className={input} placeholder="2023" /></Campo>
          <Campo label="Kilometraje"><input name="km" type="number" min={0} className={input} /></Campo>
        </div>
        <Boton type="submit">Guardar vehículo</Boton>
        <p className="mt-2 text-center text-[12.5px] text-muted">¿Muchas unidades? Usa la carga masiva por Excel en el back office.</p>
      </form>
      </details>}
    </Pantalla>
  );
}
