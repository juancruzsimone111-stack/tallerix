import { notFound } from "next/navigation";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navEmpresa, pesos } from "@/components/app";
import { cita, esTarde, fotos } from "@/lib/citas";
import { requiereEmpresa } from "@/lib/sesion";
import { aprobar, cancelar, disputar } from "../../actions";

const OK: Record<string, string> = {
  agendada: "¡Listo! Tu cita quedó confirmada y el pago está protegido.",
  cancelada: "La cita se canceló y el dinero apartado regresó a tu saldo.",
  aprobada: "Aprobaste el servicio. Se liberó el pago al taller y arrancó tu garantía de 15 días.",
  disputa: "Abrimos la disputa. El pago queda retenido mientras la revisamos.",
};

export default async function DetalleCita({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { empresa } = await requiereEmpresa();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const c = await cita(id, { empresa: empresa.id });
  if (!c) notFound();
  const evidencia = ["terminada", "aprobada", "en_disputa"].includes(c.status) ? await fotos(c.id) : [];
  const tarde = esTarde(c.scheduled_at);

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navEmpresa} activo="/empresa/citas" atras="/empresa/citas">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="font-serif text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[14px] text-ink-2">{c.taller}</p>
        <p className="text-[13px] text-muted">{c.direccion}</p>
      </Tarjeta>

      {c.status === "confirmada" && (
        <>
          <Titulo>Código de llegada</Titulo>
          <Tarjeta className="text-center">
            <p className="font-mono text-[34px] font-bold tracking-[0.2em] text-ind-d">{c.qr_code}</p>
            <p className="mt-1 text-[14px] text-muted">El conductor lo muestra en el taller al llegar.</p>
          </Tarjeta>
          <form action={cancelar} className="mt-6">
            <input type="hidden" name="cita" value={c.id} />
            {tarde && (
              <p className="mb-3 rounded-xl border border-warn-b bg-warn-l px-4 py-3 text-[14px] text-warn-ink">
                Faltan menos de 24 h: cancelar ahora cuesta <b>{pesos(Math.round(c.price * 10) / 100)}</b> (10% del servicio).
              </p>
            )}
            <Boton type="submit" variante="peligro">Cancelar cita</Boton>
          </form>
        </>
      )}

      {evidencia.length > 0 && (
        <>
          <Titulo>Fotos del trabajo</Titulo>
          <div className="grid grid-cols-2 gap-2">
            {evidencia.map((f) =>
              f.src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} src={f.src} alt="Evidencia del servicio" className="aspect-square w-full rounded-xl border border-line object-cover" />
              ) : (
                <div key={f.id} className="grid aspect-square place-items-center rounded-xl border border-dashed border-line text-[13px] text-muted">Foto de prueba</div>
              ),
            )}
          </div>
        </>
      )}

      {c.status === "terminada" && (
        <>
          <Titulo>¿Quedó bien?</Titulo>
          <p className="mb-3 text-[14px] text-ink-2">
            Tienes hasta el <b>{c.approval_deadline ? fechaHora(c.approval_deadline) : "plazo indicado"}</b> para aprobar o reportar un problema. Si no haces nada, se aprueba sola.
          </p>
          <form action={aprobar}>
            <input type="hidden" name="cita" value={c.id} />
            <Boton type="submit">Aprobar y liberar pago</Boton>
          </form>
          <form action={disputar} className="mt-4">
            <input type="hidden" name="cita" value={c.id} />
            <textarea name="motivo" required minLength={10} rows={3} placeholder="Cuéntanos qué salió mal (mínimo 10 caracteres)" className={`${input} h-auto py-3`} />
            <Boton type="submit" variante="peligro" className="mt-2">Reportar un problema</Boton>
          </form>
        </>
      )}

      {c.status === "aprobada" && (
        <p className="mt-6 rounded-xl border border-ok-b bg-ok-l px-4 py-3 text-[14px] text-ok-ink">Garantía de 15 días activa desde la aprobación.</p>
      )}
    </Pantalla>
  );
}
