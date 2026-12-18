import { Aviso, Boton, Campo, Pantalla, Tarjeta, Vacio, hora, hoyCdmx, input, navEmpresa, pesos } from "@/components/app";
import { db } from "@/lib/db";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { agendar } from "../actions";

type Servicio = { id: string; price: number; duration_min: number; workshops: { name: string; address: string; status: string; score: number | null } | null; service_catalog: { name: string; category: string } | null };

export default async function Agendar({ searchParams }: { searchParams: Promise<{ vehiculo?: string; servicio?: string; fecha?: string; e?: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const q = await searchParams;
  const visibles = await vehiculosVisibles(empresa, u.id);
  const hoy = hoyCdmx();
  let fecha = q.fecha && /^\d{4}-\d{2}-\d{2}$/.test(q.fecha) && q.fecha >= hoy ? q.fecha : hoy;

  const [{ data: vehiculos }, { data: serviciosRaw }, { data: w }] = await Promise.all([
    db().from("vehicles").select("id, fleet_code, brand, model, plate").eq("company_id", empresa.id).is("archived_at", null).order("fleet_code"),
    db().from("workshop_services").select("id, price, duration_min, workshops!inner(name, address, status, score), service_catalog(name, category)").eq("active", true).eq("workshops.status", "activo"),
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
  ]);
  const misVehiculos = (vehiculos ?? []).filter((v) => !visibles || visibles.includes(v.id));
  const servicios = ((serviciosRaw ?? []) as unknown as Servicio[]).sort((a, b) => (a.service_catalog?.name ?? "").localeCompare(b.service_catalog?.name ?? "") || Number(b.workshops?.score ?? 0) - Number(a.workshops?.score ?? 0));
  const elegido = servicios.find((s) => s.id === q.servicio);
  const vehiculoOk = misVehiculos.some((v) => v.id === q.vehiculo);
  const disponible = Number(w?.balance ?? 0) - Number(w?.frozen ?? 0);

  let horarios: { inicio: string; libres: number }[] = [];
  if (elegido && vehiculoOk) {
    const ahora = Date.now() + 60 * 60 * 1000;
    for (let i = 0; i <= (q.fecha ? 0 : 7); i++) {
      if (i > 0) { const f = new Date(`${hoy}T12:00:00Z`); f.setUTCDate(f.getUTCDate() + i); fecha = f.toISOString().slice(0, 10); }
      const { data } = await db().rpc("horarios_disponibles", { p_workshop_service: elegido.id, p_fecha: fecha });
      horarios = ((data ?? []) as { inicio: string; libres: number }[]).filter((h) => h.libres > 0 && new Date(h.inicio).getTime() > ahora);
      if (horarios.length) break;
    }
  }

  return (
    <Pantalla titulo="Agendar servicio" sub="Precio cerrado · el pago queda protegido hasta que apruebes" nav={navEmpresa} activo="/empresa" atras="/empresa">
      <Aviso error={q.e} />
      {misVehiculos.length === 0 ? (
        <Vacio>{visibles ? "No tienes vehículos asignados. Pídele a tu administrador que te asigne uno." : "Primero agrega un vehículo en la pestaña Vehículos."}</Vacio>
      ) : (
        <form method="get">
          <Campo label="Vehículo">
            <select name="vehiculo" defaultValue={q.vehiculo ?? ""} required className={input}>
              <option value="" disabled>Elige un vehículo</option>
              {misVehiculos.map((v) => (
                <option key={v.id} value={v.id}>{v.fleet_code ? `Unidad ${v.fleet_code} · ` : ""}{v.brand} {v.model}{v.plate ? ` · ${v.plate}` : ""}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Servicio y taller">
            <select name="servicio" defaultValue={q.servicio ?? ""} required className={input}>
              <option value="" disabled>Elige un servicio</option>
              {servicios.map((s) => (
                <option key={s.id} value={s.id}>{s.service_catalog?.name} · {s.workshops?.name} · {pesos(s.price)}</option>
              ))}
            </select>
          </Campo>
          <Campo label="Día">
            <input type="date" name="fecha" min={hoy} defaultValue={fecha} required className={input} />
          </Campo>
          <Boton type="submit" variante={elegido && vehiculoOk ? "secundario" : "primario"}>Ver horarios</Boton>
        </form>
      )}

      {elegido && vehiculoOk && (
        <form action={agendar} className="mt-6">
          <input type="hidden" name="vehiculo" value={q.vehiculo} />
          <input type="hidden" name="servicio" value={elegido.id} />
          <Tarjeta className="mb-4">
            <b className="block text-[16px]">{elegido.service_catalog?.name}</b>
            <span className="block text-[14px] text-ink-2">{elegido.workshops?.name} · {elegido.workshops?.address}</span>
            <span className="mt-2 block cifra text-[24px] font-medium text-ind-d">{pesos(elegido.price)}</span>
            <span className="text-[13px] text-muted">Dura unos {elegido.duration_min} min · garantía de 15 días</span>
          </Tarjeta>
          {horarios.length === 0 ? (
            <Vacio>No hay horarios libres ese día. Prueba con otro.</Vacio>
          ) : (
            <fieldset>
              <legend className="mb-2 text-[14px] font-bold text-ink-2">Horario</legend>
              <div className="mb-5 grid grid-cols-4 gap-2">
                {horarios.map((h, i) => (
                  <label key={h.inicio} className="cursor-pointer rounded-xl border border-line bg-card py-2.5 text-center text-[15px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind has-[:checked]:text-white">
                    <input type="radio" name="inicio" value={h.inicio} required defaultChecked={i === 0} className="sr-only" />
                    {hora(h.inicio)}
                  </label>
                ))}
              </div>
              {disponible < elegido.price && <Aviso error="insufficient_funds" />}
              <Boton type="submit" disabled={disponible < elegido.price}>Confirmar y apartar {pesos(elegido.price)}</Boton>
              <p className="mt-2 text-center text-[13px] text-muted">Si cancelas con menos de 24 h se cobra el 10% del servicio.</p>
            </fieldset>
          )}
        </form>
      )}
    </Pantalla>
  );
}
