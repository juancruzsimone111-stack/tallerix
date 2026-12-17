import { notFound } from "next/navigation";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navTaller, pesos } from "@/components/app";
import { SubirFotos } from "@/components/subir-fotos";
import { cita, esTarde, fotos } from "@/lib/citas";
import { requiereTaller } from "@/lib/sesion";
import { cancelarTaller, subirFotos, terminar } from "../../actions";

const OK: Record<string, string> = {
  llegada: "Vehículo recibido. El servicio quedó en proceso.",
  fotos: "Fotos guardadas.",
  terminada: "Servicio terminado. El cliente tiene 24 h para aprobar; si no responde, se aprueba solo.",
  cancelada: "La cita se canceló y se avisó al cliente.",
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

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navTaller} activo="/taller" atras="/taller">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="font-serif text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[13px] text-muted">Precio cerrado. La comisión de Tallerix se descuenta al liberar el pago.</p>
      </Tarjeta>

      {c.status === "en_proceso" && (
        <>
          <Titulo>Fotos del trabajo terminado ({despues}/2 mínimo)</Titulo>
          <form action={subirFotos}>
            <input type="hidden" name="cita" value={c.id} />
            <SubirFotos />
          </form>
          <form action={terminar} className="mt-6">
            <input type="hidden" name="cita" value={c.id} />
            <Boton type="submit" disabled={despues < 2}>Marcar como terminado</Boton>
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
            <input name="motivo" required minLength={5} placeholder="Motivo de la cancelación" className={input} />
            <Boton type="submit" variante="peligro" className="mt-2">Cancelar cita</Boton>
          </form>
        </>
      )}
    </Pantalla>
  );
}
