import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Vacio, fechaHora, hora, hoyCdmx, input, navDe } from "@/components/app";
import { diaLargo, libres, proximoDiaLibre } from "@/lib/agenda";
import { cita, esTarde } from "@/lib/citas";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { reprogramarEmpresa } from "../../../actions";

export const metadata = { title: "Reprogramar · Tallerix" };

export default async function Reprogramar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fecha?: string; e?: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const { id } = await params;
  const q = await searchParams;
  const c = await cita(id, { empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) });
  if (!c || !c.workshop_service_id) notFound();
  if (!["confirmada", "pendiente_pago"].includes(c.status) || esTarde(c.scheduled_at)) redirect(`/empresa/citas/${id}?e=reprogramar_tarde`);
  const hoy = hoyCdmx();
  const pedida = q.fecha && /^\d{4}-\d{2}-\d{2}$/.test(q.fecha) && q.fecha >= hoy ? q.fecha : null;
  let fecha = pedida ?? hoy;
  let horarios = pedida ? await libres(c.workshop_service_id, pedida) : [];
  const proximo = !horarios.length ? await proximoDiaLibre(c.workshop_service_id, fecha) : null;
  if (!pedida && proximo) { fecha = proximo.fecha; horarios = proximo.horarios; }
  horarios = horarios.filter((h) => h.inicio !== c.scheduled_at);

  return (
    <Pantalla titulo="Reprogramar cita" sub={c.taller} nav={navDe(empresa.rol)} activo="/empresa/citas" atras={`/empresa/citas/${c.id}`}>
      <Aviso error={q.e} />
      <Tarjeta className="mb-4">
        <p className="text-[13px] text-muted">Horario actual</p>
        <b className="text-[16px]">{fechaHora(c.scheduled_at)}</b>
        <p className="text-[14px] text-ink-2">{c.servicio} · mismo precio, sin costo</p>
      </Tarjeta>
      <form method="get">
        <Campo label="Día"><input type="date" name="fecha" min={hoy} defaultValue={fecha} required className={input} /></Campo>
        <Boton type="submit" variante="secundario">Ver horarios de ese día</Boton>
      </form>
      <form action={reprogramarEmpresa} className="mt-6">
        <input type="hidden" name="cita" value={c.id} />
        {horarios.length === 0 ? (
          <Vacio>
            No hay lugar ese día.
            {proximo && <> El día más próximo con lugar es el <Link className="font-semibold text-link underline" href={`?fecha=${proximo.fecha}`}>{diaLargo(proximo.fecha)}</Link>.</>}
          </Vacio>
        ) : (
          <fieldset>
            <legend className="mb-2 text-[14px] font-bold text-ink-2">Horarios libres · {diaLargo(fecha)}</legend>
            <div className="mb-5 grid grid-cols-4 gap-2">
              {horarios.map((x, i) => (
                <label key={x.inicio} className="cursor-pointer rounded-xl border border-line bg-card py-2.5 text-center text-[15px] font-bold has-[:checked]:border-ind has-[:checked]:bg-ind has-[:checked]:text-white">
                  <input type="radio" name="inicio" value={x.inicio} required defaultChecked={i === 0} className="sr-only" />{hora(x.inicio)}
                </label>
              ))}
            </div>
            <Boton type="submit">Cambiar a este horario</Boton>
            <p className="mt-2 text-center text-[13px] text-muted">Puedes reprogramar sin costo hasta 24 horas antes.</p>
          </fieldset>
        )}
      </form>
    </Pantalla>
  );
}
