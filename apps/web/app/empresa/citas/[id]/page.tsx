import { FacturaCliente } from "@/components/factura-orden";
import { PropuestaHorario } from "@/components/propuesta";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BotonConfirmar } from "@/components/confirmar";
import { CampoArchivos } from "@/components/archivos";
import { Galeria } from "@/components/galeria";
import { enlaceComoLlegar } from "@/lib/mapas";
import { mediosDeCita } from "@/lib/media";
import { APROBACION } from "@/lib/ordenes";
import { Aviso, Boton, Estado, Pantalla, Tarjeta, Titulo, fechaHora, input, navDe, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { cita, esTarde, fotos, seguimiento } from "@/lib/citas";
import { CodigoQR } from "@/components/qr";
import { Refrescar } from "@/components/refrescar";
import { Adicionales, Checklist, SelectorEtiquetas } from "@/components/seguimiento";
import { db } from "@/lib/db";
import { CamposMotivo, CancelacionInfo, DisputaInfo, type Disputa } from "@/components/transparencia";
import { requiereEmpresa, vehiculosVisibles } from "@/lib/sesion";
import { TrasladosCliente } from "@/components/traslado";
import { trasladosDeCita } from "@/lib/traslados";
import { agregarADisputaEmpresa, aprobar, calificar, cancelar, disputar, reclamarGarantia, resolverExtra } from "../../actions";

const OK: Record<string, string> = {
  agendada: "Listo. Tu cita quedó confirmada y el pago está protegido.",
  cancelada: "La cita se canceló. El dinero apartado regresó a tu saldo.",
  aprobada: "Aprobaste el servicio. Se liberó el pago al taller y arrancó tu garantía de 90 días.",
  disputa: "Abrimos la disputa. El pago queda retenido mientras el equipo de Tallerix la revisa.",
  calificada: "Gracias por calificar. Ayuda a otros a elegir buenos talleres.",
  extra_aprobado: "Aprobaste el adicional. El taller ya puede hacerlo.",
  extra_por_pagar: "Aprobaste el adicional. Falta pagarlo para que el taller lo haga.",
  extra_rechazado: "Rechazaste el adicional. El taller termina el servicio original al precio acordado.",
  garantia: "Registramos tu reclamo de garantía. Lleva la unidad al taller sin costo; el taller y Tallerix te contactan para agendar.",
  por_aprobar: "Listo. Tu cita espera la aprobación de tu gestor de flota.",
  reprogramada: "Cambiamos la cita al nuevo horario. El taller ya lo sabe.",
  guardado: "Agregamos tus archivos.",
  traslado: "Guardamos el traslado. Si es externo, ya le mandamos el enlace.",
  traslado_quitado: "Quitamos el traslado.",
};

export default async function DetalleCita({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { u, empresa } = await requiereEmpresa();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const c = await cita(id, { empresa: empresa.id, vehiculos: await vehiculosVisibles(empresa, u.id) });
  if (!c) notFound();
  const esAdmin = empresa.rol === "admin";
  const seg = await seguimiento(c.id);
  const [evidencia, { data: resena }, { data: garantia }, { data: penal }, { data: disputa }] = await Promise.all([
    ["terminada", "aprobada", "en_disputa"].includes(c.status) ? fotos(c.id) : Promise.resolve([]),
    db().from("reviews").select("rating, comment, workshop_reply, tags").eq("booking_id", c.id).maybeSingle(),
    db().from("warranties").select("expires_at, claimed_at, status, claim_reason").eq("booking_id", c.id).maybeSingle(),
    db().from("penalties").select("target, amount, reason").eq("booking_id", c.id),
    db().from("disputes").select("id, reason, status, resolution, created_at, workshop_response, workshop_responded_at, respond_by, decide_by").eq("booking_id", c.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const tarde = esTarde(c.scheduled_at);
  const [medios, { data: gente }, traslados] = await Promise.all([
    mediosDeCita(c.id),
    db().from("bookings").select("approval_note, solicito:profiles!bookings_requested_by_fkey(full_name, email), aprobo:profiles!bookings_approved_by_fkey(full_name, email)").eq("id", c.id).maybeSingle(),
    trasladosDeCita(c.id),
  ]);
  const g = gente as unknown as { approval_note: string | null; solicito: { full_name: string | null; email: string | null } | null; aprobo: { full_name: string | null; email: string | null } | null } | null;
  const nombre = (p?: { full_name: string | null; email: string | null } | null) => p?.full_name ?? p?.email ?? "—";
  const cargoTarde = Math.round(c.price * 10) / 100;
  const garantiaVigente = garantia && garantia.status !== "reclamada" && new Date(garantia.expires_at) > new Date();

  return (
    <Pantalla titulo={c.servicio} sub={c.vehiculo} nav={navDe(empresa.rol)} activo="/empresa/citas" atras="/empresa/citas">
      <Aviso error={e} ok={ok ? OK[ok] : undefined} />
      <Tarjeta>
        <div className="flex items-center justify-between"><Estado status={c.status} /><b className="cifra text-[22px] text-ind-d">{pesos(c.price)}</b></div>
        <p className="mt-3 text-[15px]"><b>{fechaHora(c.scheduled_at)}</b></p>
        <p className="text-[14px] text-ink-2">{c.taller}</p>
        <p className="text-[13px] text-muted">{c.direccion}</p>
        <dl className="mt-3 grid grid-cols-[96px_1fr] gap-y-1 border-t border-dashed border-line pt-3 text-[13px]">
          <dt className="text-muted">Orden</dt><dd className="cifra">{c.work_order ?? "—"}</dd>
          <dt className="text-muted">Pidió</dt><dd>{nombre(g?.solicito)}</dd>
          <dt className="text-muted">Aprobación</dt><dd>{APROBACION[c.approval_status ?? ""] ?? "—"}{g?.aprobo ? ` · ${nombre(g.aprobo)}` : ""}</dd>
          {g?.approval_note && <><dt className="text-muted">Nota</dt><dd>{g.approval_note}</dd></>}
        </dl>
        {["confirmada", "en_taller", "en_proceso", "terminada"].includes(c.status) && (
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={enlaceComoLlegar(c.lat, c.lng, c.direccion)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] font-semibold"><span aria-hidden>📍</span> Cómo llegar</a>
            {c.telefono_taller && <a href={`tel:${c.telefono_taller}`} className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold">Llamar al taller</a>}
          </div>
        )}
      </Tarjeta>

      {c.status === "pendiente_pago" && c.approval_status === "pendiente" && (
        <Tarjeta className="mt-3 border-senal">
          <p className="text-[15px] font-semibold">Esperando la aprobación del gestor de flota</p>
          <p className="text-[13px] text-ink-2">{esAdmin ? "Apruébala o recházala desde Pendientes." : "Te avisamos por correo cuando la apruebe."}</p>
          {esAdmin && <Link href="/empresa/pendientes" className="mt-2 inline-block text-[14px] font-semibold text-link">Ir a Pendientes →</Link>}
        </Tarjeta>
      )}

      {["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "aprobada"].includes(c.status) && (
        <TrasladosCliente citaId={c.id} origen="empresa" traslados={traslados} vehiculo={c.vehiculo} fecha={fechaHora(c.scheduled_at)} editable={c.status !== "aprobada"} />
      )}

      {c.status === "cancelada" && <CancelacionInfo c={c} penal={penal} vista="empresa" metodo="cuenta_corriente" reagendar={"/empresa/agendar"} />}

      {c.status === "aprobada" && <FacturaCliente cita={c.id} />}
      {c.status === "confirmada" && <PropuestaHorario cita={c.id} propuesto={c.proposed_at} nota={c.proposed_note} volver="/empresa" />}
      {c.status === "confirmada" && (
        <>
          <Titulo>Código de llegada</Titulo>
          <Tarjeta className="text-center">
            <CodigoQR codigo={c.qr_code} size={180} />
            <p className="cifra mt-3 text-[26px] font-medium tracking-[0.25em] text-ind-d">{c.qr_code}</p>
            <p className="mt-1 text-[14px] text-muted">El conductor lo muestra en el taller al llegar.</p>
          </Tarjeta>
          <div className="mt-6">
            {tarde ? (
              <button disabled className="h-12 w-full rounded-full border border-line bg-surf text-[16px] font-semibold text-faint">Reprogramar (ya no disponible)</button>
            ) : (
              <Link href={`/empresa/citas/${c.id}/reprogramar`} className="flex h-12 w-full items-center justify-center rounded-full bg-ind text-[16px] font-semibold text-white">Reprogramar sin costo</Link>
            )}
            {tarde && <p className="mt-1 text-center text-[12.5px] text-muted">Faltan menos de 24 horas: ya no se puede reprogramar.</p>}
          </div>
          {esAdmin && (
            <details className="mt-4">
              <summary className="cursor-pointer list-none text-center text-[15px] font-semibold text-err-ink">Cancelar cita</summary>
              <form action={cancelar} className="mt-3">
                <input type="hidden" name="cita" value={c.id} />
                <CamposMotivo rol="empresa" />
                <BotonConfirmar titulo={tarde ? "¿Cancelar con menos de 24 horas?" : "¿Cancelar la cita?"} confirmar="Sí, cancelar"
                  mensaje={tarde ? <>Se cobra el 10% del total: <b>{pesos(cargoTarde)}</b>. Regresan <b>{pesos(c.price - cargoTarde)}</b> al saldo de la cuenta corriente.</> : <>Sin costo: regresa el 100% (<b>{pesos(c.price)}</b>) al saldo de la cuenta corriente.</>}>
                  Cancelar cita
                </BotonConfirmar>
              </form>
            </details>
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
          <Adicionales adicionales={seg.adicionales} citaId={c.id} resolver={resolverExtra} puedeDecidir={esAdmin} precioBase={c.price} />
          <p className="mt-2 text-[12.5px] text-muted">{esAdmin ? "Si lo apruebas, se aparta del saldo de la cuenta corriente y se cobra al aprobar el trabajo terminado." : "Tu gestor de flota da la aprobación final; ya le avisamos. Se cobra de la cuenta corriente de la empresa."}</p>
        </>
      )}

      {(evidencia.length > 0 || medios.some((m) => m.author_role === "taller")) && (
        <>
          <Titulo>Fotos y video del trabajo</Titulo>
          <Galeria medios={[...evidencia.map((f) => ({ id: f.id, kind: "foto" as const, url: f.src })), ...medios.filter((m) => m.author_role === "taller" && m.subject === "reporte")]} />
        </>
      )}

      {c.status === "terminada" && (
        esAdmin ? (
          <>
            <Titulo>¿Quedó bien?</Titulo>
            <p className="mb-3 text-[14px] text-ink-2">Tienes hasta el <b>{c.approval_deadline ? fechaHora(c.approval_deadline) : "plazo indicado"}</b>; si no haces nada, se aprueba sola.</p>
            <form action={aprobar}><input type="hidden" name="cita" value={c.id} /><Boton type="submit">Aprobar y liberar pago</Boton></form>
            <details className="mt-4 rounded-xl border border-line bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 text-center text-[15px] font-semibold text-err-ink">Reportar un problema</summary>
              <form action={disputar} className="border-t border-line p-4">
                <input type="hidden" name="cita" value={c.id} />
                <p className="mb-3 text-[13px] text-muted">El pago se detiene. El taller tiene 72 horas para responder y Tallerix decide en las 72 horas siguientes.</p>
                <textarea name="motivo" required minLength={10} rows={3} placeholder="¿Qué salió mal?" className={`${input} mb-3 h-auto py-3`} />
                <CampoArchivos name="medios" carpeta="reporte" requerido max={6} etiqueta="Fotos o video del problema" ayuda="Si es un ruido, graba un video corto con sonido." />
                <Boton type="submit" variante="peligro">Enviar reporte</Boton>
              </form>
            </details>
          </>
        ) : <p className="mt-4 text-[14px] text-muted">Tu gestor de flota revisa y aprueba el trabajo.</p>
      )}

      <DisputaInfo d={disputa as Disputa} vista="empresa" citaId={c.id} medios={medios} agregar={agregarADisputaEmpresa} />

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
            <Tarjeta>
              <p className="text-[12px] font-semibold uppercase tracking-wide text-warn-ink">Garantía reclamada · {garantia.status === "resuelta" ? "resuelta" : "en revisión"}</p>
              <p className="mt-1 text-[14px]">{fechaHora(garantia.claimed_at)}: {garantia.claim_reason}</p>
              <div className="mt-2"><Galeria medios={medios.filter((m) => m.subject === "garantia")} /></div>
              {garantia.status !== "resuelta" && <p className="mt-2 text-[13px] text-ink-2">Siguiente paso: el taller te contacta para revisar la unidad sin costo. Si no responde en 72 h, Tallerix interviene.</p>}
            </Tarjeta>
          ) : garantiaVigente ? (
            <details className="rounded-xl border border-line bg-card">
              <summary className="cursor-pointer list-none px-4 py-3 text-[14px]">Vigente hasta el <b>{fechaHora(garantia.expires_at)}</b>. <span className="font-semibold text-link">Reclamar garantía</span></summary>
              <form action={reclamarGarantia} className="border-t border-line p-4">
                <input type="hidden" name="cita" value={c.id} />
                <textarea name="motivo" required minLength={10} rows={2} placeholder="¿Qué está fallando?" className={`${input} mb-3 h-auto py-3`} />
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
