import { Aviso } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereTaller } from "@/lib/sesion";
import { guardarHorarios } from "../actions";
import { ShellPortal } from "../shell";

const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

export default async function Horarios({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, taller } = await requiereTaller();
  const q = await searchParams;
  const { data } = await db().from("schedules").select("weekday, opens, closes, parallel_slots").eq("workshop_id", taller.id);
  const de = (d: number) => data?.find((s) => s.weekday === d);

  return (
    <ShellPortal taller={taller.nombre} esAdmin={u.esAdmin} activo="/portal/horarios" titulo="Horarios" sub="Define cuándo atiendes y cuántos vehículos recibes a la vez">
      <Aviso error={q.e} ok={q.ok} />
      <Panel>
        <form action={guardarHorarios}>
          <div className="divide-y divide-line">
            {ORDEN.map((d) => {
              const s = de(d);
              return (
                <div key={d} className="grid grid-cols-2 items-center gap-3 py-3 sm:grid-cols-[160px_1fr_1fr_1fr]">
                  <label className="col-span-2 flex items-center gap-2 text-[15px] font-bold sm:col-span-1">
                    <input type="checkbox" name={`abierto_${d}`} defaultChecked={!!s} className="h-5 w-5 accent-[var(--color-ind)]" />{DIAS[d]}
                  </label>
                  <label className="text-[13px] text-muted">Abre<input type="time" name={`abre_${d}`} defaultValue={s?.opens?.slice(0, 5) ?? "08:00"} className={campo} /></label>
                  <label className="text-[13px] text-muted">Cierra<input type="time" name={`cierra_${d}`} defaultValue={s?.closes?.slice(0, 5) ?? "19:00"} className={campo} /></label>
                  <label className="text-[13px] text-muted">Vehículos a la vez<input type="number" min={1} max={20} name={`lugares_${d}`} defaultValue={s?.parallel_slots ?? 2} className={campo} /></label>
                </div>
              );
            })}
          </div>
          <p className="my-3 text-[13px] text-muted">Las citas ya agendadas se respetan. Los cambios aplican a los horarios que se ofrezcan desde ahora.</p>
          <div className="max-w-xs"><BotonEnvio enviando="Guardando…">Guardar horarios</BotonEnvio></div>
        </form>
      </Panel>
    </ShellPortal>
  );
}
