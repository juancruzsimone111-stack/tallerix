import { notFound } from "next/navigation";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navParticular, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { cita, esTarde, fotos, seguimiento } from "@/lib/citas";
import { CodigoQR } from "@/components/qr";
import { Refrescar } from "@/components/refrescar";
import { Adicionales, Checklist, SelectorEtiquetas } from "@/components/seguimiento";
import { db } from "@/lib/db";
import { requiereParticular } from "@/lib/sesion";
import { aprobarParticular as aprobar, calificarParticular as calificar, cancelarParticular as cancelar, disputarParticular as disputar, garantiaParticular as reclamarGarantia, simularPago, pagarConTarjeta, resolverExtraParticular as resolverExtra, simularPagoExtra, pagarExtraConTarjeta } from "../../actions";
import { Cuenta } from "./cuenta";
import { modoStripe, stripe } from "@/lib/stripe";

const OK: Record<string, string> = {
  agendada: "Listo. Tu cita quedó confirmada y el pago está protegido.",
  cancelada: "La cita se canceló. Si ya habías pagado, el reembolso llega a tu tarjeta en 5 a 10 días hábiles.",
  pagada: "Pago recibido. Tu cita quedó confirmada y el dinero protegido hasta que apruebes.",
  aprobada: "Aprobaste el servicio. Se liberó el pago al taller y arrancó tu garantía de 15 días.",
  disputa: "Abrimos la disputa. El pago queda retenido mientras el equipo de Tallerix la revisa.",
  calificada: "Gracias por calificar. Ayuda a otros a elegir buenos talleres.",
  extra_aprobado: "Aprobaste el adicional. El taller ya puede hacerlo.",
  extra_por_pagar: "Aprobaste el adicional. Falta pagarlo para que el taller lo haga.",
  extra_rechazado: "Rechazaste el adicional. El taller termina el servicio original al precio acordado.",
  garantia: "Registramos tu reclamo de garantía. El taller y Tallerix te contactan para revisarlo.",
};

export default async function DetalleCita({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const u = await requiereParticular();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const c = await cita(id, { cliente: u.id });
  if (!c) notFound();
  const esAdmin = true; // el particular decide sobre sus propias citas
  const { data: apartado } = await db().from("bookings").select("slot_hold_until").eq("id", c.id).maybeSingle();
  const seg = await seguimiento(c.id);
  const [evidencia, { data: resena }, { data: garantia }, { data: penal }, { data: disputa }] = await Promise.all([
    ["terminada", "aprobada", "en_disputa"].includes(c.status) ? fotos(c.id) : Promise.resolve([]),
    db().from("reviews").select("rating, comment, workshop_reply, tags").eq("booking_id", c.id).maybeSingle(),
    db().from("warranties").select("expires_at, claimed_at, status, claim_reason").eq("booking_id", c.id).maybeSingle(),
    db().from("penalties").select("target, amount, reason").eq("booking_id", c.id),
    db().from("disputes").select("reason, status, resolution, created_at").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const tarde = esTarde(c.scheduled_at);
  const garantiaVigente = garantia && !garantia.claimed_at && new Date(garantia.expires_at) > new Date();

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navParticular} activo="/mi/citas" atras="/mi/citas">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="cifra text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[14px] text-ink-2">{c.taller}</p>
        <p className="text-[13px] text-muted">{c.direccion}</p>
      </Tarjeta>

      {c.status === "pendiente_pago" && (
        <>
          <Titulo>Pago</Titulo>
          <Tarjeta>
            {apartado?.slot_hold_until && <Cuenta hasta={apartado.slot_hold_until} />}
            <p className="mt-2 text-[14px] text-ink-2">Pagas <b>{pesos(c.price)}</b> con tarjeta. Tallerix guarda el dinero y se lo libera al taller solo cuando apruebes el servicio.</p>
            {stripe() && (modoStripe() === "real" || u.esAdmin) ? (
              <form action={pagarConTarjeta} className="mt-3">
                <input type="hidden" name="cita" value={c.id} />
                <BotonEnvio enviando="Abriendo pago seguro…">Pagar {pesos(c.price)} con tarjeta</BotonEnvio>
                {modoStripe() === "prueba" && <p className="mt-1 text-center text-[12px] text-muted">Modo prueba de Stripe: usa la tarjeta 4242 4242 4242 4242, cualquier fecha futura y CVC.</p>}
              </form>
            ) : u.esAdmin ? (
              <form action={simularPago} className="mt-3">
                <input type="hidden" name="cita" value={c.id} />
                <BotonEnvio enviando="Procesando…">Simular pago (modo prueba)</BotonEnvio>
                <p className="mt-1 text-center text-[12px] text-muted">Solo visible para el equipo Tallerix mientras activamos tarjetas.</p>
              </form>
            ) : (
              <p className="mt-3 rounded-xl border border-ind-b bg-ind-l px-4 py-3 text-[14px] text-link">El pago con tarjeta se activa muy pronto. Te avisaremos por correo para completar tu cita.</p>
            )}
          </Tarjeta>
          <form action={cancelar} className="mt-4">
            <input type="hidden" name="cita" value={c.id} />
            <Boton type="submit" variante="secundario">Cambiar de horario o taller</Boton>
          </form>
        </>
      )}

      {c.status === "cancelada" && (penal ?? []).length > 0 && (
        <Tarjeta className="mt-3 border-warn-b">
          {(penal ?? []).map((p, i) => (
            <p key={i} className="text-[14px] text-warn-ink">
              {p.target === "taller" ? <>El taller canceló con menos de 24 h. Te devolvemos el 100% y Tallerix te da <b>{pesos(Number(p.amount) / 2)}</b> de compensación.</> : <>Cancelación con menos de 24 h: se cobró <b>{pesos(p.amount)}</b> (10%).</>}
            </p>
          ))}
        </Tarjeta>
      )}

      {c.status === "confirmada" && (
        <>
          <Titulo>Código de llegada</Titulo>
          <Tarjeta className="text-center">
            <CodigoQR codigo={c.qr_code} size={180} />
            <p className="cifra mt-3 text-[26px] font-medium tracking-[0.25em] text-ind-d">{c.qr_code}</p>
            <p className="mt-1 text-[14px] text-muted">Muéstralo en el taller al llegar.</p>
          </Tarjeta>
          {esAdmin && (
            <form action={cancelar} className="mt-6">
              <input type="hidden" name="cita" value={c.id} />
              {tarde && (
                <p className="mb-3 rounded-xl border border-warn-b bg-warn-l px-4 py-3 text-[14px] text-warn-ink">
                  Faltan menos de 24 h: cancelar ahora cuesta <b>{pesos(Math.round(c.price * 10) / 100)}</b> (10% del servicio).
                </p>
              )}
              <Boton type="submit" variante="peligro">Cancelar cita</Boton>
            </form>
          )}
        </>
      )}

      {["en_taller", "en_proceso", "terminada", "aprobada", "en_disputa"].includes(c.status) && seg.tareas.length > 0 && (
        <>
          {c.status === "en_proceso" && <Refrescar cada={15} />}
          <Titulo>{c.status === "en_proceso" ? "Avance en vivo" : "Avance del servicio"}</Titulo>
          <Checklist tareas={seg.tareas} />
        </>
      )}
      {seg.adicionales.length > 0 && (
        <>
          <Titulo>Trabajo adicional</Titulo>
          <Adicionales adicionales={seg.adicionales} citaId={c.id} resolver={resolverExtra} puedeDecidir={esAdmin} />
          {seg.adicionales.filter((a) => a.status === "por_pagar").map((a) => (
            <div key={a.id} className="mt-2 rounded-xl border border-line bg-card p-4">
              <p className="text-[14px]">Aprobaste el adicional. Falta pagar <b className="cifra">{pesos(a.price)}</b> para que el taller lo haga.</p>
              {stripe() && (modoStripe() === "real" || u.esAdmin) ? (
                <form action={pagarExtraConTarjeta} className="mt-3"><input type="hidden" name="cita" value={c.id} /><input type="hidden" name="extra" value={a.id} /><BotonEnvio enviando="Abriendo pago seguro…">Pagar {pesos(a.price)} con tarjeta</BotonEnvio></form>
              ) : u.esAdmin ? (
                <form action={simularPagoExtra} className="mt-3"><input type="hidden" name="cita" value={c.id} /><input type="hidden" name="extra" value={a.id} /><BotonEnvio enviando="Procesando…">Simular pago (modo prueba)</BotonEnvio></form>
              ) : <p className="mt-2 text-[13px] text-muted">El pago con tarjeta se activa muy pronto.</p>}
            </div>
          ))}
        </>
      )}

      {evidencia.length > 0 && (
        <>
          <Titulo>Fotos del trabajo</Titulo>
          <div className="grid grid-cols-2 gap-2">
            {evidencia.map((f) => f.src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <a key={f.id} href={f.src} target="_blank" rel="noreferrer"><img src={f.src} alt="Evidencia del servicio" className="aspect-square w-full rounded-xl border border-line object-cover" /></a>
            ) : (
              <div key={f.id} className="grid aspect-square place-items-center rounded-xl border border-dashed border-line text-[13px] text-muted">Foto de prueba</div>
            ))}
          </div>
        </>
      )}

      {c.status === "terminada" && (
        esAdmin ? (
          <>
            <Titulo>¿Quedó bien?</Titulo>
            <p className="mb-3 text-[14px] text-ink-2">Tienes hasta el <b>{c.approval_deadline ? fechaHora(c.approval_deadline) : "plazo indicado"}</b>. Si no haces nada, se aprueba sola.</p>
            <form action={aprobar}><input type="hidden" name="cita" value={c.id} /><Boton type="submit">Aprobar y liberar pago</Boton></form>
            <form action={disputar} className="mt-4">
              <input type="hidden" name="cita" value={c.id} />
              <textarea name="motivo" required minLength={10} rows={3} placeholder="Cuéntanos qué salió mal (mínimo 10 caracteres)" className={`${input} h-auto py-3`} />
              <Boton type="submit" variante="peligro" className="mt-2">Reportar un problema</Boton>
            </form>
          </>
        ) : null
      )}

      {c.status === "en_disputa" && disputa && (
        <Tarjeta className="mt-4 border-err-b"><p className="text-[14px] text-err-ink"><b>Disputa en revisión.</b> Motivo: {disputa.reason}</p></Tarjeta>
      )}

      {c.status === "aprobada" && (
        <>
          <Titulo>Calificación</Titulo>
          {resena ? (
            <Tarjeta>
              <p className="text-[20px] text-warn-ink">{"★".repeat(resena.rating)}<span className="text-faint">{"★".repeat(5 - resena.rating)}</span></p>
              {(resena.tags ?? []).length > 0 && <p className="mt-1 text-[13px] text-muted">{(resena.tags as string[]).join(" · ").replaceAll("_", " ")}</p>}
              {resena.comment && <p className="mt-1 text-[14px]">{resena.comment}</p>}
              {resena.workshop_reply && <p className="mt-2 rounded-xl bg-surf px-3 py-2 text-[13px]"><b>El taller respondió:</b> {resena.workshop_reply}</p>}
            </Tarjeta>
          ) : (
            <form action={calificar}>
              <input type="hidden" name="cita" value={c.id} />
              <fieldset className="mb-3 grid grid-cols-5 gap-2">
                <legend className="mb-1.5 text-[14px] font-bold text-ink-2">¿Cuántas estrellas le das?</legend>
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="cursor-pointer rounded-xl border border-line bg-card py-2.5 text-center text-[16px] font-bold has-[:checked]:border-warn-b has-[:checked]:bg-warn-l has-[:checked]:text-warn-ink">
                    <input type="radio" name="estrellas" value={n} required className="sr-only" />{n} ★
                  </label>
                ))}
              </fieldset>
              <SelectorEtiquetas />
              <textarea name="comentario" rows={2} placeholder="¿Qué tal el servicio? (opcional)" className={`${input} h-auto py-3`} />
              <label className="mt-2 block text-[13px] text-muted">Si das 1 o 2 estrellas, agrega una foto que muestre el problema:
                <input type="file" name="foto" accept="image/*" className="mt-1 block w-full text-[14px] text-ink" />
              </label>
              <div className="mt-2"><BotonEnvio enviando="Enviando…">Enviar calificación</BotonEnvio></div>
            </form>
          )}

          <Titulo>Garantía de 15 días</Titulo>
          {garantia?.claimed_at ? (
            <Tarjeta><p className="text-[14px]">Reclamo registrado el {fechaHora(garantia.claimed_at)}: {garantia.claim_reason}</p></Tarjeta>
          ) : garantiaVigente ? (
            <form action={reclamarGarantia}>
              <input type="hidden" name="cita" value={c.id} />
              <p className="mb-2 text-[14px] text-ink-2">Vigente hasta el <b>{fechaHora(garantia.expires_at)}</b>. Si algo del servicio falla, repórtalo aquí.</p>
              <textarea name="motivo" required minLength={10} rows={2} placeholder="¿Qué está fallando? (mínimo 10 caracteres)" className={`${input} h-auto py-3`} />
              <Boton type="submit" variante="secundario" className="mt-2">Reclamar garantía</Boton>
            </form>
          ) : <p className="text-[14px] text-muted">La garantía ya venció.</p>}
        </>
      )}
    </Pantalla>
  );
}
