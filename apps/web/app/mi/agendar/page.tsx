import { preciosParaAuto } from "@/lib/precios";
import { redirect } from "next/navigation";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Vacio, hora, hoyCdmx, input, navParticular, pesos } from "@/components/app";
import Link from "next/link";
import { db } from "@/lib/db";
import { diaLargo, proximoDiaLibre } from "@/lib/agenda";
import { requiereParticular } from "@/lib/sesion";
import { agendarParticular } from "../actions";

type Serv = { id: string; price: number; duration_min: number; workshops: { name: string; address: string; status: string }; service_catalog: { name: string; code: string } };

export default async function AgendarParticular({ searchParams }: { searchParams: Promise<{ servicio?: string; auto?: string; fecha?: string; e?: string }> }) {
  const u = await requiereParticular();
  const q = await searchParams;
  const hoy = hoyCdmx();
  let fecha = q.fecha && /^\d{4}-\d{2}-\d{2}$/.test(q.fecha) && q.fecha >= hoy ? q.fecha : hoy;
  if (!q.servicio || !/^[0-9a-f-]{36}$/i.test(q.servicio)) redirect("/mi/diagnostico");

  const [{ data: s }, { data: autos }] = await Promise.all([
    db().from("workshop_services").select("id, price, duration_min, workshops!inner(name, address, status), service_catalog(name, code)").eq("id", q.servicio).eq("active", true).maybeSingle(),
    db().from("vehicles").select("id, brand, model, year").eq("owner_profile_id", u.id).is("company_id", null).is("archived_at", null).order("created_at"),
  ]);
  const serv = s as unknown as Serv | null;
  if (!serv || serv.workshops.status !== "activo") redirect("/mi/diagnostico");
  const auto = (autos ?? []).find((a) => a.id === q.auto) ?? autos?.[0];
  const pa = auto ? (await preciosParaAuto([serv.id], auto.id)).get(serv.id) : undefined;
  if (pa && !pa.atiende) redirect(`/mi/talleres?servicio=${serv.service_catalog.code}&auto=${auto?.id ?? ""}&e=no_atiende_vehiculo`);
  if (pa) serv.price = pa.precio;

  const ahora = Date.now() + 60 * 60 * 1000; // al menos 1 h de anticipación
  const libresDe = async (f: string) => {
    const { data: h } = await db().rpc("horarios_disponibles", { p_workshop_service: serv.id, p_fecha: f });
    return ((h ?? []) as { inicio: string; libres: number }[]).filter((x) => x.libres > 0 && new Date(x.inicio).getTime() > ahora);
  };
  let horarios = await libresDe(fecha);
  // Si el día no tiene lugar, buscamos el día más próximo con lugar (hasta 3 semanas)
  const proximo = !horarios.length ? await proximoDiaLibre(serv.id, fecha) : null;
  if (!q.fecha && proximo) { fecha = proximo.fecha; horarios = proximo.horarios; }

  return (
    <Pantalla titulo="Elige tu horario" sub={serv.workshops.name} nav={navParticular} activo="/mi" atras={`/mi/talleres?servicio=${serv.service_catalog.code}&auto=${auto?.id ?? ""}`}>
      <Aviso error={q.e} />
      <Tarjeta className="mb-4">
        <b className="block text-[16px]">{serv.service_catalog.name}</b>
        <span className="block text-[14px] text-ink-2">{serv.workshops.name} · {serv.workshops.address}</span>
        <span className="mt-2 block cifra text-[26px] font-medium text-ind-d">{pesos(serv.price)}</span>
        <span className="text-[13px] text-muted">Precio cerrado · tarda {serv.duration_min >= 60 ? `${Math.floor(serv.duration_min / 60)} h${serv.duration_min % 60 ? ` ${serv.duration_min % 60} min` : ""}` : `${serv.duration_min} min`} · garantía de 90 días. Si el servicio termina después del cierre, se entrega al día siguiente.</span>
      </Tarjeta>

      <form method="get">
        <input type="hidden" name="servicio" value={serv.id} />
        {(autos ?? []).length > 1 ? (
          <Campo label="Auto">
            <select name="auto" defaultValue={auto?.id} className={input}>
              {(autos ?? []).map((a) => <option key={a.id} value={a.id}>{a.brand} {a.model} {a.year}</option>)}
            </select>
          </Campo>
        ) : <input type="hidden" name="auto" value={auto?.id ?? ""} />}
        <Campo label="Día"><input type="date" name="fecha" min={hoy} defaultValue={fecha} required className={input} /></Campo>
        <Boton type="submit" variante="secundario">Ver horarios de ese día</Boton>
      </form>

      <form action={agendarParticular} className="mt-6">
        <input type="hidden" name="auto" value={auto?.id ?? ""} />
        <input type="hidden" name="servicio" value={serv.id} />
        {horarios.length === 0 ? (
          <Vacio>No hay lugar ese día.{proximo ? <> El día más próximo con lugar es el <Link className="font-semibold text-link underline" href={`?servicio=${serv.id}&auto=${auto?.id ?? ""}&fecha=${proximo.fecha}`}>{diaLargo(proximo.fecha)}</Link>.</> : " Prueba con otro taller."}</Vacio>
        ) : (
          <fieldset>
            <legend className="mb-2 text-[14px] font-bold text-ink-2">Horarios libres · {diaLargo(fecha)}</legend>
            <div className="mb-5 grid grid-cols-4 gap-2">
              {horarios.map((x, i) => (
                <label key={x.inicio} className="cursor-pointer rounded-xl border border-line bg-card py-2.5 text-center text-[15px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind has-[:checked]:text-white">
                  <input type="radio" name="inicio" value={x.inicio} required defaultChecked={i === 0} className="sr-only" />
                  {hora(x.inicio)}
                </label>
              ))}
            </div>
            <Boton type="submit">Continuar al pago · {pesos(serv.price)}</Boton>
            <p className="mt-2 text-center text-[13px] text-muted">Apartamos tu horario 15 minutos mientras pagas. Cancelar con menos de 24 h cuesta el 10%.</p>
          </fieldset>
        )}
      </form>
    </Pantalla>
  );
}
