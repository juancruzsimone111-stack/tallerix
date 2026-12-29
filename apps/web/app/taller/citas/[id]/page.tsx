import { Recepcion } from "@/components/recepcion";
import { FacturaTaller } from "@/components/factura-orden";
import { GarantiaTaller } from "@/components/garantia-taller";
import { notFound } from "next/navigation";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navTaller, pesos } from "@/components/app";
import { CampoArchivos } from "@/components/archivos";
import { BotonConfirmar } from "@/components/confirmar";
import { Galeria } from "@/components/galeria";
import { SubirFotos } from "@/components/subir-fotos";
import { TrasladosTaller } from "@/components/traslado";
import { trasladosDeCita } from "@/lib/traslados";
import { Adicionales } from "@/components/seguimiento";
import { CamposMotivo, CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";
import { cita, esTarde, fotos, seguimiento } from "@/lib/citas";
import { db } from "@/lib/db";
import { DIAS_DEPOSITO, masDiasHabiles, neto } from "@/lib/dinero";
import { mediosDeCita } from "@/lib/media";
import { requiereTaller } from "@/lib/sesion";
import { cancelarTaller, guardarReporteTaller, noLlego, perdonarCargo, retirarExtra, proponerHorario, marcarTarea, proponerExtra, responderDisputa, terminar } from "../../actions";

const OK: Record<string, string> = {
  llegada: "Vehículo recibido. El servicio quedó en proceso.",
  traslado: "Traslado actualizado. El cliente ya lo ve.",
  fotos: "Guardamos tu reporte.",
  terminada: "Servicio terminado. El cliente tiene 24 h para aprobar; si no responde, se aprueba solo.",
  cancelada: "La cita se canceló y se avisó al cliente.",
  extra: "Enviamos el adicional al cliente con la foto. Espera su respuesta antes de hacerlo.",
  respuesta: "Tu respuesta quedó guardada. El cliente y Tallerix ya la ven.",
};
const corto = (d: Date) => new Intl.DateTimeFormat("es-MX", { timeZone: "America/Mexico_City", weekday: "short", day: "numeric", month: "short" }).format(d).replace(/\./g, "");

export default async function CitaTaller({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { taller } = await requiereTaller();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const c = await cita(id, { taller: taller.id });
  if (!c) notFound();
  const [evidencia, seg, medios, { data: extra }, { data: disputa }, { data: penal }, { data: misServicios }, { data: wk }] = await Promise.all([
    c.status === "confirmada" ? Promise.resolve([]) : fotos(c.id),
    seguimiento(c.id), mediosDeCita(c.id),
    db().from("bookings").select("commission_rate, approval_deadline, workshop_notes, approved_at, cliente:profiles!bookings_customer_profile_id_fkey(full_name, phone, email), companies(legal_name), payments(status, released_at)").eq("id", c.id).maybeSingle(),
    db().from("disputes").select("id, reason, status, resolution, created_at, workshop_response, workshop_responded_at, respond_by, decide_by").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    c.status === "cancelada" || c.status === "no_show" ? db().from("penalties").select("target, amount").eq("booking_id", c.id).eq("status", "aplicada") : Promise.resolve({ data: [] as { target: string; amount: number }[] }),
    db().from("workshop_services").select("id, price, kind, service_catalog(name, price_min, price_max)").eq("workshop_id", taller.id).eq("active", true),
    db().from("workshops").select("max_cancellations_quarter").eq("id", taller.id).maybeSingle(),
  ]);
  const x = extra as unknown as { commission_rate: number | null; workshop_notes: string | null; approved_at: string | null; cliente: { full_name: string | null; phone: string | null; email: string | null } | null; companies: { legal_name: string } | null; payments: { status: string; released_at: string | null }[] | { status: string; released_at: string | null } | null } | null;
  const pago = Array.isArray(x?.payments) ? x?.payments[0] : x?.payments;
  const tasa = Number(x?.commission_rate ?? 0);
  const totalExtras = seg.adicionales.filter((a) => a.status === "aprobado").reduce((s, a) => s + a.price, 0);
  const total = c.price + totalExtras;
  const recibes = neto(total, tasa);
  const despues = evidencia.filter((f) => f.kind === "despues").length;
  const tarde = esTarde(c.scheduled_at);
  const pendienteExtra = seg.adicionales.some((a) => a.status === "propuesto" || a.status === "por_pagar");
  const hoyMx = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }));
  const inicioTrim = new Date(hoyMx.getFullYear(), Math.floor(hoyMx.getMonth() / 3) * 3, 1);
  const { count: cancelMes } = await db().from("bookings").select("id", { count: "exact", head: true }).eq("workshop_id", taller.id).eq("cancelled_by", "taller").gte("cancelled_at", inicioTrim.toISOString());
  const tope = wk?.max_cancellations_quarter ?? 3;
  const traslados = await trasladosDeCita(c.id);
  type MS = { id: string; price: number; kind: string; service_catalog: { name: string; price_min: number; price_max: number } | null };
  const termometro = (p: MS) => !p.service_catalog ? "" : p.price < p.service_catalog.price_min ? "🟦 debajo del mercado" : p.price > p.service_catalog.price_max ? "🟥 arriba del mercado" : "🟩 en rango";

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navTaller} activo="/taller" atras="/taller">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><span className="cifra text-[13px] text-muted">{c.work_order}</span></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <dl className="mt-3 grid grid-cols-[110px_1fr] gap-y-1 border-t border-dashed border-line pt-3 text-[14px]">
          <dt className="text-muted">Cliente</dt><dd>{x?.companies?.legal_name ? `${x.companies.legal_name} · ` : ""}{x?.cliente?.full_name ?? x?.cliente?.email ?? "—"}</dd>
          {x?.cliente?.phone && <><dt className="text-muted">Teléfono</dt><dd><a href={`tel:${x.cliente.phone}`} className="font-semibold text-link">{x.cliente.phone}</a></dd></>}
          <dt className="text-muted">Precio</dt><dd className="cifra">{pesos(total)}{totalExtras ? ` (incluye ${pesos(totalExtras)} de adicionales)` : ""}</dd>
          <dt className="text-muted">Comisión</dt><dd className="cifra">{tasa ? `−${pesos(total - recibes)} (${Math.round(tasa * 100)}%)` : "$0.00 · periodo sin comisión"}</dd>
          <dt className="text-muted">Recibes</dt><dd className="cifra text-[16px] font-semibold">{pesos(recibes)}</dd>
        </dl>
      </Tarjeta>
      <TrasladosTaller traslados={traslados} />

      {c.status === "pendiente_pago" && (
        <Tarjeta className="mt-3 border-senal"><p className="text-[14px]"><b>Horario reservado.</b> {c.approval_status === "pendiente" ? "Espera la aprobación del gestor de flota del cliente." : "El cliente está pagando."} No recibas el vehículo hasta que diga Confirmada.</p></Tarjeta>
      )}

      {c.status === "en_proceso" && <Recepcion cita={c.id} />}
      {c.status === "en_proceso" && (
        <>
          <Titulo>Avance del servicio</Titulo>
          <p className="mb-2 text-[13px] text-muted">El cliente ve este avance en vivo. Toca cada etapa al terminarla.</p>
          <div className="rounded-xl border border-line bg-card">
            {seg.tareas.map((t, i) => (
              <form key={t.id} action={marcarTarea} className={i ? "border-t border-line" : ""}>
                <input type="hidden" name="cita" value={c.id} /><input type="hidden" name="tarea" value={t.id} /><input type="hidden" name="hecha" value={t.done_at ? "no" : "si"} />
                <button className="flex w-full items-center gap-3 px-4 py-3 text-left">
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${t.done_at ? "border-ok bg-ok text-white" : "border-line"}`}>
                    {t.done_at && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>}
                  </span>
                  <span className={`text-[15px] ${t.done_at ? "font-semibold text-ok-ink" : ""}`}>{t.label}</span>
                </button>
              </form>
            ))}
          </div>

          <Titulo>Trabajo adicional</Titulo>
          <Adicionales adicionales={seg.adicionales} citaId={c.id} puedeDecidir={false} vista="taller" precioBase={c.price} retirar={retirarExtra} />
          {seg.adicionales.some((a) => a.status === "propuesto") && <p className="mt-2 rounded-lg bg-warn-l px-3 py-2 text-[13px] text-warn-ink">En espera de respuesta del cliente (máximo 24 h). Le avisamos en la app y por correo. No hagas el trabajo hasta que lo apruebe.</p>}
          {!pendienteExtra && (
            <details className="mt-2 rounded-xl border border-dashed border-line bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 text-[15px] font-semibold">▸ Reportar trabajo adicional</summary>
              <form action={proponerExtra} className="space-y-3 border-t border-line p-4">
                <input type="hidden" name="cita" value={c.id} />
                <label className="block"><span className="mb-1.5 block text-[14px] font-bold text-ink-2">Trabajo de tu catálogo *</span>
                  <select name="servicio_taller" required className={input}>
                    <option value="">Elige el trabajo o la pieza</option>
                    {((misServicios ?? []) as unknown as MS[]).map((s) => <option key={s.id} value={s.id}>{s.service_catalog?.name} · {pesos(Number(s.price))} · {termometro(s)}</option>)}
                  </select>
                </label>
                <p className="text-[12.5px] text-muted">¿No está? Agrégalo en <a href="/portal/servicios" className="font-semibold text-link underline">Servicios y precios</a> y vuelve aquí.</p>
                <input name="descripcion" maxLength={200} placeholder="Qué encontraste (opcional)" className={input} />
                <CampoArchivos name="medios" carpeta="adicional" acepta="image/*,video/*" max={3} requerido etiqueta="Foto de lo encontrado" />
                <Boton type="submit">Enviar al cliente</Boton>
              </form>
            </details>
          )}

          <Titulo>Fotos del trabajo terminado ({despues}/2 mínimo)</Titulo>
          <SubirFotos citaId={c.id} />
          <details className="mt-3 rounded-xl border border-line bg-card">
            <summary className="cursor-pointer list-none px-4 py-3 text-[14px] font-semibold">▸ Agregar video o comentario (opcional)</summary>
            <form action={guardarReporteTaller} className="space-y-3 border-t border-line p-4">
              <input type="hidden" name="cita" value={c.id} />
              <textarea name="nota" rows={2} defaultValue={x?.workshop_notes ?? ""} placeholder="Qué hiciste, piezas cambiadas, recomendaciones" className={`${input} h-auto py-3`} />
              <CampoArchivos name="medios" carpeta="reporte" acepta="video/*,image/*" max={3} etiqueta="Video o fotos extra" />
              <Boton type="submit" variante="secundario">Guardar</Boton>
            </form>
          </details>
          <form action={terminar} className="mt-6">
            <input type="hidden" name="cita" value={c.id} />
            <Boton type="submit" disabled={despues < 2 || pendienteExtra}>Marcar como terminado</Boton>
            {pendienteExtra && <p className="mt-2 text-center text-[13px] text-muted">Hay un adicional esperando respuesta del cliente.</p>}
            {despues < 2 && <p className="mt-2 text-center text-[13px] text-muted">Sube al menos 2 fotos para poder terminar.</p>}
          </form>
        </>
      )}

      {(evidencia.length > 0 || medios.some((m) => m.author_role === "taller")) && c.status !== "en_proceso" && (
        <><Titulo>Fotos y video</Titulo><Galeria medios={[...evidencia.map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...medios.filter((m) => m.author_role === "taller" && m.subject === "reporte")]} /></>
      )}

      {["terminada", "aprobada"].includes(c.status) && (
        <>
          <Titulo>¿Cuándo cobras?</Titulo>
          <ol className="space-y-2 rounded-xl border border-line bg-card p-4 text-[14px]">
            <li className={c.status === "terminada" ? "font-semibold" : "text-muted"}>1. El cliente aprueba{c.approval_deadline ? ` (a más tardar ${fechaHora(c.approval_deadline)}; si no responde, se aprueba solo)` : ""}.</li>
            <li className={pago?.status === "liberado" ? "text-muted" : c.status === "aprobada" ? "font-semibold" : ""}>2. Se libera el pago: <b>{pesos(recibes)}</b>{pago?.released_at ? ` · liberado ${fechaHora(pago.released_at)}` : ""}.</li>
            <li>3. Llega a tu cuenta registrada {pago?.released_at ? <>el <b>{corto(masDiasHabiles(pago.released_at, DIAS_DEPOSITO))}</b></> : `${DIAS_DEPOSITO} días hábiles después de liberado`}. Te avisamos por correo.</li>
            <li className="text-muted">Si el cliente abre un reporte antes de aprobar, el pago se detiene hasta que Tallerix decida. Los reclamos de garantía (90 días) no detienen un pago ya liberado.</li>
          </ol>
        </>
      )}

      <GarantiaTaller cita={c.id} />
      {c.status === "aprobada" && Number(c.price) > 0 && <FacturaTaller cita={c.id} empresa={!!c.company_id} />}
      {(c.status === "no_show" || (c.status === "cancelada" && (c.cancelled_by === "cliente" || c.cancelled_by === "empresa"))) && (penal ?? []).some((p) => p.target !== "taller") && (
        <form action={perdonarCargo} className="mt-4 rounded-2xl border border-line bg-card p-4">
          <input type="hidden" name="cita" value={c.id} />
          <p className="text-[14px] text-ink-2">Al cliente se le cobró el 10% ({pesos((penal ?? []).filter((p) => p.target !== "taller").reduce((t, p) => t + Number(p.amount), 0))}). Si fue una emergencia, puedes perdonarlo: se le devuelve completo y tu 5% se cancela.</p>
          <div className="mt-2"><BotonConfirmar titulo="¿Perdonar el cargo?" confirmar="Sí, perdonar" variante="primario" mensaje={<>El cliente recibe la devolución completa y tú dejas de recibir tu parte de ese cargo.</>}>Perdonar el cargo</BotonConfirmar></div>
        </form>
      )}
      {c.status === "confirmada" && (
        <>
          <p className="mt-6 text-[14px] text-ink-2">Cuando llegue el vehículo, escanea su QR o escribe su código en la Agenda.</p>
          {Date.now() >= new Date(c.scheduled_at).getTime() + 30 * 60_000 ? (
            <details className="mt-4 rounded-2xl border border-line bg-card px-4 py-3">
              <summary className="cursor-pointer list-none text-[15px] font-semibold">El cliente no llegó</summary>
              <form action={noLlego} className="mt-3 space-y-3">
                <input type="hidden" name="cita" value={c.id} />
                <p className="text-[13.5px] text-ink-2">Ya pasaron 30 minutos de la hora. Al confirmarlo: se libera el horario, al cliente se le cobra el <b>10% ({pesos(Math.round(c.price * 10) / 100)})</b> y se le devuelve el resto. La mitad de ese cargo es para ti y te llega con tus pagos. No afecta tu puntuación.</p>
                <textarea name="nota" maxLength={300} rows={2} placeholder="Opcional: le llamamos y no contestó, etc." className={`${input} h-auto py-2`} />
                <BotonConfirmar titulo="¿Confirmas que no llegó?" confirmar="Sí, no llegó" mensaje={<>El cliente recibe un aviso y puede reportarlo si sí llegó; Tallerix lo revisa.</>}>Registrar que no llegó</BotonConfirmar>
              </form>
            </details>
          ) : (
            <p className="mt-2 text-[13px] text-muted">Si el cliente no llega, podrás registrarlo desde 30 minutos después de la hora de la cita.</p>
          )}
          {c.proposed_at ? (
            <p className="mt-6 rounded-xl bg-surf px-4 py-3 text-[14px] text-ink-2">Propusiste el <b>{fechaHora(c.proposed_at)}</b>. Esperando la respuesta del cliente.</p>
          ) : (
            <details className="mt-6 rounded-2xl border border-line bg-card px-4 py-3">
              <summary className="cursor-pointer list-none text-[15px] font-semibold">Proponer otro horario <span className="block text-[13px] font-normal text-muted">Si el cliente acepta, no cuenta como cancelación.</span></summary>
              <form action={proponerHorario} className="mt-3 space-y-2">
                <input type="hidden" name="cita" value={c.id} />
                <div className="grid grid-cols-2 gap-2"><input type="date" name="fecha" required className={input} /><input type="time" name="hora" required step={1800} className={input} /></div>
                <input name="nota" maxLength={200} placeholder="Motivo (ej. falla del elevador)" className={input} />
                <Boton type="submit" variante="secundario">Enviar propuesta</Boton>
              </form>
            </details>
          )}
          <details className="mt-6">
            <summary className="cursor-pointer list-none text-center text-[15px] font-semibold text-err-ink">Cancelar cita</summary>
            <form action={cancelarTaller} className="mt-3">
              <input type="hidden" name="cita" value={c.id} />
              <p className="mb-3 rounded-xl border border-warn-b bg-warn-l px-4 py-3 text-[13.5px] text-warn-ink">
                Llevas <b>{cancelMes ?? 0} de {tope}</b> cancelaciones este trimestre. Las primeras {tope} no afectan tu score; desde la siguiente, cada cancelación te resta puntos hasta que termine el trimestre.
              </p>
              <CamposMotivo rol="taller" />
              <BotonConfirmar titulo="¿Cancelar la cita?" confirmar="Sí, cancelar"
                mensaje={tarde ? <>Faltan menos de 24 h: se te descuenta <b>{pesos(Math.round(c.price * 10) / 100)}</b> (10%) del siguiente pago, la mitad se abona al cliente y cuenta para tus {tope} cancelaciones del trimestre.</> : <>Al cliente se le devuelve el 100%. Cuenta para tus {tope} cancelaciones del trimestre; pasado ese número, tu score baja.</>}>
                Cancelar cita
              </BotonConfirmar>
            </form>
          </details>
        </>
      )}
      {c.status === "cancelada" && <CancelacionInfo c={c} penal={penal} vista="taller" />}
      <DisputaInfo d={disputa as Disputa} vista="taller" responder={responderDisputa} citaId={c.id} medios={medios} />
    </Pantalla>
  );
}
