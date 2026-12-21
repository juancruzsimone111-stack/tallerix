import { CampoVin } from "@/components/campo-vin";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, input, navParticular } from "@/components/app";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";
import { agregarAuto, quitarAuto } from "../actions";

export default async function MisAutos({ searchParams }: { searchParams: Promise<{ ok?: string; e?: string; nuevo?: string }> }) {
  const u = await requiereParticular();
  const { ok, e, nuevo } = await searchParams;
  const { data: autos } = await db().from("vehicles").select("id, brand, model, year, plate, mileage_km")
    .eq("owner_profile_id", u.id).is("company_id", null).is("archived_at", null).order("created_at");
  const anio = new Date().getFullYear();

  return (
    <Pantalla titulo="Mis vehículos" nav={navParticular} activo="/mi/autos">
      <Aviso error={e} ok={ok} />
      <div className="space-y-2">
        {(autos ?? []).map((a) => (
          <Tarjeta key={a.id}>
            <a href={`/mi/autos/${a.id}`} className="block"><b className="block text-[16px]">{a.brand} {a.model} {a.year}</b></a>
            <span className="text-[13px] text-muted">{a.plate ?? "Sin placas"}{a.mileage_km ? ` · ${Number(a.mileage_km).toLocaleString("es-MX")} km` : ""}</span>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a href={`/mi/autos/${a.id}`} className="flex h-10 items-center justify-center rounded-full border border-ink text-[14px] font-semibold">Ver detalle</a>
              <a href={`/mi/diagnostico?auto=${a.id}`} className="flex h-10 items-center justify-center rounded-full bg-ind text-[14px] font-semibold text-white">Agendar</a>
              {(autos ?? []).length > 1 && (
                <form action={quitarAuto} className="col-span-2"><input type="hidden" name="id" value={a.id} /><button className="h-10 w-full rounded-xl border border-line text-[14px] font-bold text-muted">Quitar</button></form>
              )}
            </div>
          </Tarjeta>
        ))}
      </div>

      <details open={nuevo === "1" || !(autos ?? []).length} className="mt-6 rounded-xl border border-line bg-card">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-center gap-2 text-[16px] font-semibold text-link">+ Agregar vehículo</summary>
      <form action={agregarAuto} className="border-t border-line p-4">
      <p className="mb-3 text-[13px] text-muted">El de tu pareja, tu hijo o un segundo auto: cada uno lleva su historial.</p>
        <CampoVin />
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Marca"><input name="marca" required className={input} /></Campo>
          <Campo label="Modelo"><input name="modelo" required className={input} /></Campo>
          <Campo label="Año"><input name="anio" type="number" required min={1980} max={anio + 1} className={input} /></Campo>
          <Campo label="Kilometraje"><input name="km" type="number" min={0} className={input} /></Campo>
        </div>
        <Campo label="Placas (opcional)"><input name="placas" maxLength={12} className={`${input} uppercase`} /></Campo>
        <Boton type="submit">Guardar vehículo</Boton>
      </form>
      </details>
    </Pantalla>
  );
}
