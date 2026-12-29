import { SITIO } from "@/lib/stripe";
import { FacturaCliente } from "@/components/factura-orden";
import { PropuestaHorario } from "@/components/propuesta";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonConfirmar } from "@/components/confirmar";
import { CampoArchivos } from "@/components/archivos";
import { Galeria } from "@/components/galeria";
import { enlaceComoLlegar } from "@/lib/mapas";
import { mediosDeCita } from "@/lib/media";
import { comprobanteDevolucion } from "@/lib/reembolsos";
import { alternativasPara } from "@/lib/alternativas";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navParticular, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { cita, esTarde, fotos, seguimiento } from "@/lib/citas";
import { CodigoQR } from "@/components/qr";
import { TrasladosCliente } from "@/components/traslado";
import { trasladosDeCita } from "@/lib/traslados";
import { Refrescar } from "@/components/refrescar";
import { Adicionales, Checklist, SelectorEtiquetas } from "@/components/seguimiento";
import { db } from "@/lib/db";
import { CamposMotivo, CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";
import { requiereParticular } from "@/lib/sesion";
import { aprobarParticular as aprobar, agregarADisputa, calificarParticular as calificar, cancelarParticular as cancelar, disputarParticular as disputar, garantiaParticular as reclamarGarantia, linkDePago, reportarSiLlegue, simularPago, pagarConTarjeta, resolverExtraParticular as resolverExtra, simularPagoExtra, pagarExtraConTarjeta } from "../../actions";
import { Cuenta } from "./cuenta";
import { modoStripe, stripe } from "@/lib/stripe";
import { intentoDePago, pkStripe } from "@/lib/intento-pago";
import { PagoEmbebido } from "@/components/pago-embebido";

const OK: Record<string, string> = {
  agendada: "Listo. Tu cita quedó confirmada y el pago está protegido.",
  cancelada: "La cita se canceló. Si ya habías pagado, el reembolso llega a tu tarjeta en 5 a 10 días hábiles.",
  pagada: "Pago recibido. Tu cita quedó confirmada y el dinero protegido hasta que apruebes.",
  aprobada: "Aprobaste el servicio. Se liberó el pago al taller y arrancó tu garantía de 90 días.",
  disputa: "Abrimos la disputa. El pago queda retenido mientras el equipo de Tallerix la revisa.",
  calificada: "Gracias por calificar. Ayuda a otros a elegir buenos talleres.",
  extra_aprobado: "Aprobaste el adicional. El taller ya puede hacerlo.",
  extra_por_pagar: "Aprobaste el adicional. Falta pagarlo para que el taller lo haga.",
  extra_rechazado: "Rechazaste el adicional. El taller termina el servicio original al precio acordado.",
  garantia: "Registramos tu reclamo de garantía. El taller y Tallerix te contactan para revisarlo.",
  reprogramada: "Listo, cambiamos tu cita al nuevo horario. El taller ya lo sabe.",
  guardado: "Agregamos tus archivos.",
  traslado: "Guardamos el traslado. Si es externo, ya le mandamos el enlace.",
  traslado_quitado: "Quitamos el traslado.",
};

export default async function DetalleCita({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string; link?: string }> }) {
  const u = await requiereParticular();
  const { id } = await params;
  const { ok, e, link } = await searchParams;
  const c = await cita(id, { cliente: u.id });
  if (!c) notFound();
  const esAdmin = true; // el particular decide sobre sus propias citas
  const [{ data: apartado }, { data: pago }] = await Promise.all([
    db().from("bookings").select("slot_hold_until").eq("id", c.id).maybeSingle(),
    db().from("payments").select("status").eq("booking_id", c.id).maybeSingle(),
  ]);
  const seg = await seguimiento(c.id);
  const [evidencia, { data: resena }, { data: garantia }, { data: penal }, { data: disputa }] = await Promise.all([
    ["terminada", "aprobada", "en_disputa"].includes(c.status) ? fotos(c.id) : Promise.resolve([]),
    db().from("reviews").select("rating, comment, workshop_reply, tags").eq("booking_id", c.id).maybeSingle(),
    db().from("warranties").select("expires_at, claimed_at, status, claim_reason").eq("booking_id", c.id).maybeSingle(),
    db().from("penalties").select("target, amount, reason").eq("booking_id", c.id),
    db().from("disputes").select("id, reason, status, resolution, created_at, workshop_response, workshop_responded_at, respond_by, decide_by").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const tarde = esTarde(c.scheduled_at);
  const traslados = await trasladosDeCita(c.id);
  const [medios, comprobante, alternativas] = await Promise.all([
    mediosDeCita(c.id),
    c.status === "cancelada" ? comprobanteDevolucion(c.id) : Promise.resolve(null),
    c.status === "cancelada" && c.cancelled_by === "taller" && c.workshop_service_id ? alternativasPara(c.workshop_service_id, c.vehicle_id) : Promise.resolve([]),
  ]);
  const cargoTarde = Math.round(c.price * 10) / 100;
  // Pago dentro de Tallerix: real para todos con cobro activo; en modo prueba solo el equipo
  const puedeTarjeta = !!stripe() && !!pkStripe() && (modoStripe() === "real" || u.esAdmin);
  const credito = c.status === "pendiente_pago" && !c.company_id ? Number((await db().rpc("aplicar_credito", { p_booking: c.id })).data ?? 0) : 0;
  const intento = puedeTarjeta && c.status === "pendiente_pago"
    ? await intentoDePago({ cita: c.id, monto: c.price - credito, descripcion: `${c.servicio} · ${c.taller}${credito ? ` (crédito ${credito})` : ""}`, correo: u.email }) : null;
  const garantiaVigente = garantia && garantia.status !== "reclamada" && new Date(garantia.expires_at) > new Date();

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navParticular} activo="/mi/citas" atras="/mi/citas">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="cifra text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[14px] text-ink-2">{c.taller}</p>
        <p className="text-[13px] text-muted">{c.direccion}</p>
        {["confirmada", "en_taller", "en_proceso", "terminada"].includes(c.status) && (
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={enlaceComoLlegar(c.lat, c.lng, c.direccion)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] font-semibold"><span aria-hidden>📍</span> Cómo llegar</a>
            {c.telefono_taller && <a href={`tel:${c.telefono_taller}`} className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold">Llamar al taller</a>}
          </div>
        )}
      </Tarjeta>

      {c.status === "pendiente_pago" && (
        <>
          <Titulo>Pago</Titulo>
          <Tarjeta>
            {apartado?.slot_hold_until && <Cuenta hasta={apartado.slot_hold_until} />}
            <p className="mt-2 text-[14px] text-ink-2">Pagas <b>{pesos(c.price - credito)}</b> con tarjeta{credito ? <> (aplicamos tu crédito de {pesos(credito)})</> : ""}. Tallerix guarda el dinero y se lo libera al taller solo cuando apruebes el servicio.</p>
            {intento ? (
              <div className="mt-4">
                {modoStripe() === "prueba" && <p className="mb-2 rounded-lg bg-warn-l px-3 py-2 text-[12.5px] text-warn-ink">Modo prueba: usa 4242 4242 4242 4242, cualquier fecha futura y CVC. No se cobra nada.</p>}
                <PagoEmbebido pk={pkStripe()!} secreto={intento.secreto} regreso={intento.regreso} monto={pesos(c.price - credito)} />
              </div>
            ) : stripe() && modoStripe() === "real" ? (
              <form action={pagarConTarjeta} className="mt-3">
                <input type="hidden" name="cita" value={c.id} />
                <BotonEnvio enviando="Abriendo pago seguro…">Pagar {pesos(c.price - credito)} con tarjeta</BotonEnvio>
                {modoStripe() === "prueba" && <p className="mt-1 text-center text-[12px] text-muted">Modo prueba de Stripe: usa la tarjeta 4242 4242 4242 4242, cualquier fecha futura y CVC.</p>}
              </form>
            ) : u.esAdmin ? (
              <form action={simularPago} className="mt-3">
                <input type="hidden" name="cita" value={c.id} />
                <BotonEnvio enviando="Procesando…">Simular pago (demo, sin cobro)</BotonEnvio>
                <p className="mt-1 text-center text-[12px] text-muted">Modo demo: no se cobra nada. Solo lo ve el equipo Tallerix.</p>
              </form>
            ) : (
              <p className="mt-3 rounded-xl border border-ind-b bg-ind-l px-4 py-3 text-[14px] text-link">El pago con tarjeta se activa muy pronto. Te avisaremos por correo para completar tu cita.</p>
            )}
          </Tarjeta>
          {stripe() && (link ? (
            <div className="mt-3 rounded-2xl border border-line bg-card p-4 text-[14px]">
              <p className="font-semibold">Link de pago listo · apartamos tu horario 2 h</p>
              <p className="mt-1 break-all font-mono text-[13px]">{SITIO}/pagar/{link}</p>
              <a target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`¿Me ayudas a pagar mi servicio en Tallerix? ${SITIO}/pagar/${link}`)}`} className="mt-2 inline-block font-semibold text-link">Enviar por WhatsApp</a>
            </div>
          ) : (
            <form action={linkDePago} className="mt-3 text-center"><input type="hidden" name="cita" value={c.id} /><button className="text-[14px] font-semibold text-link">¿Paga otra persona? Generar link de pago</button></form>
          ))}
          <form action={cancelar} className="mt-4">
            <input type="hidden" name="cita" value={c.id} />
            <input type="hidden" name="motivo_opcion" value="Cambio de horario o taller" />
            <Boton type="submit" variante="secundario">Cambiar de horario o taller</Boton>
          </form>
        </>
      )}

      {["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "aprobada"].includes(c.status) && (
        <TrasladosCliente citaId={c.id} origen="mi" traslados={traslados} vehiculo={c.vehiculo} fecha={fechaHora(c.scheduled_at)} editable={c.status !== "aprobada"} />
      )}

      {c.status === "no_show" && (
        <Tarjeta className="mt-4">
          <p className="text-[15px] font-semibold">El taller registró que no llegaste</p>
          <p className="mt-1 text-[14px] text-ink-2">Se cobró el 10% ({pesos(Math.round(c.price * 10) / 100)}) y te devolvemos el resto a tu tarjeta. {c.cancel_reason}</p>
          <details className="mt-3"><summary className="cursor-pointer text-[14px] font-semibold text-link">Sí llegué: reportarlo</summary>
            <form action={reportarSiLlegue} className="mt-2 space-y-2">
              <input type="hidden" name="cita" value={c.id} />
              <textarea name="detalle" rows={3} maxLength={1500} placeholder="A qué hora llegaste y con quién hablaste" className={`${input} h-auto py-2`} />
              <Boton type="submit" variante="secundario">Enviar reporte</Boton>
            </form>
          </details>
        </Tarjeta>
      )}
      {c.status === "cancelada" && <CancelacionInfo c={c} penal={penal} vista="cliente" metodo="tarjeta" comprobante={comprobante} alternativas={alternativas} sinPago={pago?.status === "fallido" || pago?.status === "pendiente"} reagendar={`/mi/diagnostico?auto=${c.vehicle_id}`} />}

      {c.status === "aprobada" && <FacturaCliente cita={c.id} />}
      {c.status === "confirmada" && <PropuestaHorario cita={c.id} propuesto={c.proposed_at} nota={c.proposed_note} volver="/mi" />}
      {c.status === "confirmada" && (
        <>
          <Titulo>Código de llegada</Titulo>
          <Tarjeta className="text-center">
            <CodigoQR codigo={c.qr_code} size={180} />
            <p className="cifra mt-3 text-[26px] font-medium tracking-[0.25em] text-ind-d">{c.qr_code}</p>
            <p className="mt-1 text-[14px] text-muted">Muéstralo en el taller al llegar.</p>
          </Tarjeta>
          <div className="mt-6">
            {tarde ? (
              <button disabled className="h-12 w-full rounded-full border border-line bg-surf text-[16px] font-semibold text-faint">Reprogramar (ya no disponible)</button>
            ) : (
              <Link href={`/mi/citas/${c.id}/reprogramar`} className="flex h-12 w-full items-center justify-center rounded-full bg-ind text-[16px] font-semibold text-white">Reprogramar sin costo</Link>
            )}
            {tarde && <p className="mt-1 text-center text-[12.5px] text-muted">Faltan menos de 24 horas: ya no se puede reprogramar.</p>}
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer list-none text-center text-[15px] font-semibold text-err-ink">Cancelar cita</summary>
            <form action={cancelar} className="mt-3">
              <input type="hidden" name="cita" value={c.id} />
              <CamposMotivo rol="cliente" />
              <BotonConfirmar titulo={tarde ? "¿Cancelar con menos de 24 horas?" : "¿Cancelar la cita?"} confirmar="Sí, cancelar"
                mensaje={tarde
                  ? <>Recuerda que con menos de 24 horas se cobra el 10% del total: <b>{pesos(cargoTarde)}</b>. Te devolvemos <b>{pesos(c.price - cargoTarde)}</b>.</>
                  : <>Es sin costo: te devolvemos el 100% (<b>{pesos(c.price)}</b>).</>}>
                Cancelar cita
              </BotonConfirmar>
            </form>
          </details>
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
          <Adicionales adicionales={seg.adicionales} citaId={c.id} resolver={resolverExtra} puedeDecidir={esAdmin} precioBase={c.price} />
          {seg.adicionales.filter((a) => a.status === "por_pagar").map((a) => (
            <div key={a.id} className="mt-2 rounded-xl border border-line bg-card p-4">
              <p className="text-[14px]">Aprobaste el adicional. Falta pagar <b className="cifra">{pesos(a.price)}</b> para que el taller lo haga.</p>
              {stripe() && modoStripe() === "real" ? (
                <form action={pagarExtraConTarjeta} className="mt-3"><input type="hidden" name="cita" value={c.id} /><input type="hidden" name="extra" value={a.id} /><BotonEnvio enviando="Abriendo pago seguro…">Pagar {pesos(a.price)} con tarjeta</BotonEnvio></form>
              ) : u.esAdmin ? (
                <form action={simularPagoExtra} className="mt-3"><input type="hidden" name="cita" value={c.id} /><input type="hidden" name="extra" value={a.id} /><BotonEnvio enviando="Procesando…">Simular pago (demo, sin cobro)</BotonEnvio></form>
              ) : <p className="mt-2 text-[13px] text-muted">El pago con tarjeta se activa muy pronto.</p>}
            </div>
          ))}
        </>
      )}

      {(evidencia.length > 0 || medios.some((m) => m.subject === "respuesta_taller" || m.subject === "reporte")) && (
        <>
          <Titulo>Fotos y video del trabajo</Titulo>
          <Galeria medios={[...evidencia.map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...medios.filter((m) => m.subject === "reporte" && m.author_role === "taller")]} />
        </>
      )}

      {c.status === "terminada" && (
        <>
          <Titulo>¿Quedó bien?</Titulo>
          <p className="mb-3 text-[14px] text-ink-2">Revisa las fotos. Tienes hasta el <b>{c.approval_deadline ? fechaHora(c.approval_deadline) : "plazo indicado"}</b>; si no haces nada, se aprueba sola.</p>
          <form action={aprobar}><input type="hidden" name="cita" value={c.id} /><Boton type="submit">Aprobar y liberar pago</Boton></form>
          <details className="mt-4 rounded-xl border border-line bg-card">
            <summary className="cursor-pointer list-none px-4 py-3 text-center text-[15px] font-semibold text-err-ink">Reportar un problema</summary>
            <form action={disputar} className="border-t border-line p-4">
              <input type="hidden" name="cita" value={c.id} />
              <p className="mb-3 text-[13px] text-muted">El pago se detiene. El taller tiene 72 horas para responder y Tallerix decide en las 72 horas siguientes.</p>
              <span className="mb-1.5 block text-[14px] font-bold text-ink-2">¿Qué salió mal? *</span>
              <textarea name="motivo" required minLength={10} rows={3} placeholder="Ej. sigue rechinando al frenar" className={`${input} mb-3 h-auto py-3`} />
              <CampoArchivos name="medios" carpeta="reporte" requerido max={6} etiqueta="Fotos o video del problema" ayuda="Si es un ruido, graba un video corto con sonido." />
              <Boton type="submit" variante="peligro">Enviar reporte</Boton>
            </form>
          </details>
        </>
      )}

      <DisputaInfo d={disputa as Disputa} vista="cliente" citaId={c.id} medios={medios} agregar={agregarADisputa} />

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
              <div className="mt-3"><CampoArchivos name="medios" carpeta="resena" max={3} etiqueta="Fotos (obligatorio si das 1 o 2 estrellas)" /></div>
              <div className="mt-2"><BotonEnvio enviando="Enviando…">Enviar calificación</BotonEnvio></div>
            </form>
          )}

          <Titulo>Garantía de 90 días</Titulo>
          {garantia?.status === "reclamada" ? (
            <Tarjeta><p className="text-[14px]">Reclamo registrado el {fechaHora(garantia.claimed_at)}: {garantia.claim_reason}</p><div className="mt-2"><Galeria medios={medios.filter((m) => m.subject === "garantia")} /></div></Tarjeta>
          ) : garantiaVigente ? (
            <details className="rounded-xl border border-line bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 text-[14px]">Vigente hasta el <b>{fechaHora(garantia.expires_at)}</b>. <span className="font-semibold text-link">Reclamar garantía</span></summary>
              <form action={reclamarGarantia} className="border-t border-line p-4">
                <input type="hidden" name="cita" value={c.id} />
                <span className="mb-1.5 block text-[14px] font-bold text-ink-2">¿Qué está fallando? *</span>
                <textarea name="motivo" required minLength={10} rows={2} className={`${input} mb-3 h-auto py-3`} />
                <CampoArchivos name="medios" carpeta="garantia" requerido max={6} etiqueta="Fotos o video" />
                <Boton type="submit" variante="secundario">Enviar reclamo</Boton>
              </form>
            </details>
          ) : <p className="text-[14px] text-muted">La garantía ya venció.</p>}
        </>
      )}
    </Pantalla>
  );
}
