import { Aviso, Boton, Campo, Pantalla, Tarjeta, Titulo, Vacio, input, navEmpresa } from "@/components/app";
import { Icon } from "@/components/ui";
import { db } from "@/lib/db";
import { requiereEmpresa } from "@/lib/sesion";
import { agregarVehiculo } from "../actions";

export default async function Vehiculos({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { empresa } = await requiereEmpresa();
  const { ok, e } = await searchParams;
  const { data } = await db().from("vehicles").select("id, fleet_code, brand, model, year, plate").eq("company_id", empresa.id).order("fleet_code");
  return (
    <Pantalla titulo="Vehículos" sub={empresa.nombre} nav={navEmpresa} activo="/empresa/vehiculos">
      <Aviso error={e} ok={ok ? "Agregamos el vehículo." : undefined} />
      {(data ?? []).length === 0 ? (
        <Vacio>Todavía no hay vehículos.</Vacio>
      ) : (
        <div className="space-y-2">
          {(data ?? []).map((v) => (
            <Tarjeta key={v.id} className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ind-l text-link"><Icon name="car" /></span>
              <span>
                <b className="block text-[15px]">{v.fleet_code ? `Unidad ${v.fleet_code}` : `${v.brand} ${v.model}`}</b>
                <span className="text-[13px] text-muted">{v.brand} {v.model} {v.year}{v.plate ? ` · ${v.plate}` : ""}</span>
              </span>
            </Tarjeta>
          ))}
        </div>
      )}

      <Titulo>Agregar vehículo</Titulo>
      <form action={agregarVehiculo}>
        <div className="grid grid-cols-2 gap-x-3">
          <Campo label="Número de unidad"><input name="unidad" className={input} placeholder="0413" /></Campo>
          <Campo label="Placas"><input name="placas" className={input} placeholder="ABC-123" /></Campo>
          <Campo label="Marca"><input name="marca" required className={input} placeholder="Nissan" /></Campo>
          <Campo label="Modelo"><input name="modelo" required className={input} placeholder="NV200" /></Campo>
        </div>
        <Campo label="Año"><input name="anio" type="number" required min={1980} max={new Date().getFullYear() + 1} className={input} placeholder="2023" /></Campo>
        <Boton type="submit">Agregar</Boton>
      </form>
    </Pantalla>
  );
}
