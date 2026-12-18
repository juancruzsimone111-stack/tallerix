import { notFound } from "next/navigation";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navTaller, pesos } from "@/components/app";
import { SubirFotos } from "@/components/subir-fotos";
import { cita, esTarde, fotos, seguimiento } from "@/lib/citas";
import { Adicionales } from "@/components/seguimiento";
import { requiereTaller } from "@/lib/sesion";
import { cancelarTaller, marcarTarea, proponerExtra, responderDisputa, terminar } from "../../actions";
import { db } from "@/lib/db";
import { CamposMotivo, CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";

const OK: Record<string, string> = {
  llegada: "Vehículo recibido. El servicio quedó en proceso.",
  fotos: "Fotos guardadas.",
  terminada: "Servicio terminado. El cliente tiene 24 h para aprobar; si no responde, se aprueba solo.",
  cancelada: "La cita se canceló y se avisó al cliente.",
  extra: "Enviamos el adicional al cliente. Espera su aprobación antes de hacerlo.",
  respuesta: "Tu respuesta quedó guardada. El cliente y Tallerix ya la ven.",
};

export default async function CitaTaller({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { taller } = await requiereTaller();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const c = await cita(id, { taller: taller.id });
  if (!c) notFound();
  const evidencia = c.status === "confirmada" ? [] : await fotos(c.id);
  const despues = evidencia.filter((f) => f.kind === "despues").length;
  const tarde = esTarde(c.scheduled_at);
  const { tareas, adicionales } = await seguimiento(c.id);
  const pendienteExtra = adicionales.some((a) => a.status === "propuesto" || a.status === "por_pagar");
  const [{ data: disputa }, { data: penal }] = await Promise.all([
    db().from("disputes").select("reason, status, resolution, created_at, workshop_response, workshop_responded_at").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    c.status === "cancelada" ? db().from("penalties").select("target, amount").eq("booking_id", c.id) : Promise.resolve({ data: [] as { target: string; amount: number }[] }),
  ]);

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navTaller} activo="/taller" atras="/taller">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="cifra text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[13px] text-muted">Precio cerrado. La comisión de Tallerix se descuenta al liberar el pago.</p>
      </Tarjeta>

      {c.status === "en_proceso" && (
        <>
          <Titulo>Avance del servicio</Titulo>
          <p className="mb-2 text-[13px] text-muted">El cliente ve este avance en vivo.</p>
          <div className="rounded-xl border border-line bg-card">
            {tareas.map((t, i) => (
              <form key={t.id} action={marcarTarea} className={i ? "border-t border-line" : ""}>
                <input type="hidden" name="cita" value={c.id} /><input type="hidden" name="tarea" value={t.id} /><input type="hidden" name="hecha" value={t.done_at ? "no" : "si"} />
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border text-[13px] ${t.done_at ? "border-ink bg-ind text-white" : "border-line"}`}>{t.done_at ? "✓" : ""}</span>
                  <span className={`text-[15px] ${t.done_at ? "text-muted line-through" : ""}`}>{t.label}</span>
                </button>
              </form>
            ))}
          </div>

          <Titulo>Trabajo adicional</Titulo>
          <Adicionales adicionales={adicionales} citaId={c.id} puedeDecidir={false} vista="taller" />
          {!pendienteExtra && (
            <details className="mt-2 rounded-xl border border-dashed border-line bg-card p-4">
              <summary className="cursor-pointer text-[15px] font-semibold">+ Reportar trabajo adicional</summary>
              <p className="mt-2 text-[13px] text-muted">El cliente lo aprueba en la app antes de que lo hagas. Si no lo aprueba, terminas el servicio original al precio acordado.</p>
              <form action={proponerExtra} className="mt-3 space-y-2">
                <input type="hidden" name="cita" value={c.id} />
                <input name="descripcion" required minLength={5} maxLength={300} placeholder="Qué encontraste y qué propones" className={input} />
                <input name="precio" required inputMode="decimal" placeholder="Precio total del adicional (MXN)" className={`${input} cifra`} />
                <Boton type="submit" variante="secundario">Enviar al cliente</Boton>
              </form>
            </details>
          )}

          <Titulo>Fotos del trabajo terminado ({despues}/2 mínimo)</Titulo>
          <SubirFotos citaId={c.id} />
          <form action={terminar} className="mt-6">
            <input type="hidden" name="cita" value={c.id} />
            <Boton type="submit" disabled={despues < 2 || pendienteExtra}>Marcar como terminado</Boton>
            {pendienteExtra && <p className="mt-2 text-center text-[13px] text-muted">Hay un adicional esperando respuesta del cliente.</p>}
            {despues < 2 && <p className="mt-2 text-center text-[13px] text-muted">Sube al menos 2 fotos para poder terminar.</p>}
          </form>
        </>
      )}

      {evidencia.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {evidencia.map((f) =>
            f.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.id} src={f.src} alt="Evidencia" className="aspect-square w-full rounded-xl border border-line object-cover" />
            ) : (
              <div key={f.id} className="grid aspect-square place-items-center rounded-xl border border-dashed border-line text-[12px] text-muted">Prueba</div>
            ),
          )}
        </div>
      )}

      {c.status === "confirmada" && (
        <>
          <p className="mt-6 text-[14px] text-ink-2">Cuando llegue el vehículo, escribe su código de llegada en la Agenda.</p>
          <Titulo>Cancelar</Titulo>
          <form action={cancelarTaller}>
            <input type="hidden" name="cita" value={c.id} />
            {tarde && (
              <p className="mb-3 rounded-xl border border-warn-b bg-warn-l px-4 py-3 text-[14px] text-warn-ink">
                Faltan menos de 24 h: cancelar genera una penalización de <b>{pesos(Math.round(c.price * 10) / 100)}</b> (10%) que se descuenta de tu siguiente pago. La mitad se le abona al cliente.
              </p>
            )}
            <CamposMotivo rol="taller" />
            <Boton type="submit" variante="peligro" className="mt-2">Cancelar cita</Boton>
          </form>
        </>
      )}
      {c.status === "cancelada" && <CancelacionInfo c={c} penal={penal} vista="taller" />}
      <DisputaInfo d={disputa as Disputa} vista="taller" responder={responderDisputa} citaId={c.id} />
    </Pantalla>
  );
}
