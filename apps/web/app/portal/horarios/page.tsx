import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { agregarCierre, guardarHorarios, quitarCierre } from "../actions";
import { btnPeligro } from "@/components/backoffice";
import { ShellPortal } from "../shell";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

export default async function Horarios({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const hoy = new Date().toISOString().slice(0, 10);
  const [{ data }, { data: cierres }] = await Promise.all([
    db().from("schedules").select("weekday, opens, closes, parallel_slots, lunch_start, lunch_end").eq("workshop_id", taller.id),
    db().from("workshop_closures").select("fecha, motivo").eq("workshop_id", taller.id).gte("fecha", hoy).order("fecha"),
  ]);
  const fecha = (f: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${f}T12:00:00Z`));
  const de = (d: number) => data?.find((s) => s.weekday === d);

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/horarios" titulo="Horarios" sub="Tu semana estándar, la hora de comida y los días especiales en que no abres">
      <Aviso error={q.e} ok={q.ok} />
      <Panel>
        <form action={guardarHorarios}>
          <div className="divide-y divide-line">
            {ORDEN.map((d) => {
              const s = de(d);
              return (
                <div key={d} className="grid grid-cols-2 items-end gap-3 py-3 sm:grid-cols-[150px_1fr_1fr_1fr_1fr_1fr]">
                  <label className="col-span-2 flex items-center gap-2 text-[15px] font-bold sm:col-span-1">
                    <input type="checkbox" name={`abierto_${d}`} defaultChecked={!!s} className="h-5 w-5 accent-[var(--color-ind)]" />{DIAS[d]}
                  </label>
                  <label className="text-[13px] text-muted">Abre<input type="time" name={`abre_${d}`} defaultValue={s?.opens?.slice(0, 5) ?? "08:00"} className={campo} /></label>
                  <label className="text-[13px] text-muted">Cierra<input type="time" name={`cierra_${d}`} defaultValue={s?.closes?.slice(0, 5) ?? "19:00"} className={campo} /></label>
                  <label className="text-[13px] text-muted">Comida desde<input type="time" name={`comida_ini_${d}`} defaultValue={s?.lunch_start?.slice(0, 5) ?? ""} className={campo} /></label>
                  <label className="text-[13px] text-muted">Comida hasta<input type="time" name={`comida_fin_${d}`} defaultValue={s?.lunch_end?.slice(0, 5) ?? ""} className={campo} /></label>
                  <label className="text-[13px] text-muted">Vehículos a la vez<input type="number" min={1} max={20} name={`lugares_${d}`} defaultValue={s?.parallel_slots ?? 2} className={campo} /></label>
                </div>
              );
            })}
          </div>
          <p className="my-3 text-[13px] text-muted">Los turnos se arman solos con la duración de cada servicio: si un servicio dura 4 h y abres a las 8, se ofrecen 8:00, 12:00 y 16:00 (el último se entrega al día siguiente). En la hora de comida no se agendan llegadas. Las citas ya agendadas se respetan.</p>
          <div className="max-w-xs"><BotonEnvio enviando="Guardando…">Guardar horarios</BotonEnvio></div>
        </form>
      </Panel>
      <div className="mt-4">
        <Panel titulo="Días especiales y festivos (cerrado)">
          <form action={agregarCierre} className="mb-4 grid gap-2 sm:grid-cols-[1fr_1fr_2fr_auto]">
            <label className="text-[13px] text-muted">Desde<input type="date" name="desde" min={hoy} required className={campo} /></label>
            <label className="text-[13px] text-muted">Hasta<input type="date" name="hasta" min={hoy} className={campo} /></label>
            <label className="text-[13px] text-muted">Motivo<input name="motivo" placeholder="Ej. Navidad, vacaciones, inventario" className={campo} /></label>
            <div className="self-end"><BotonEnvio enviando="Guardando…">Agregar</BotonEnvio></div>
          </form>
          {!(cierres ?? []).length ? <p className="text-[14px] text-muted">Sin días cerrados próximos. Te sugerimos agregar 25 de diciembre y 1 de enero.</p> : (
            <ul className="divide-y divide-line text-[14px]">
              {(cierres ?? []).map((c) => (
                <li key={c.fecha} className="flex items-center justify-between py-2"><span className="capitalize">{fecha(c.fecha)}<span className="ml-2 normal-case text-muted">{c.motivo}</span></span>
                  <form action={quitarCierre}><input type="hidden" name="fecha" value={c.fecha} /><button className={btnPeligro}>Quitar</button></form></li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </ShellPortal>
  );
}
