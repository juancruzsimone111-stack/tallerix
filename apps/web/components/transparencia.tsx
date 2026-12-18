import Link from "next/link";
import { Boton, Tarjeta, fechaHora, input, pesos } from "./app";

/* ---------- Motivos de cancelación (como en las apps de viajes: eliges uno y, si quieres, explicas) ---------- */
export type Rol = "cliente" | "empresa" | "taller";

export const MOTIVOS: Record<Rol, string[]> = {
  cliente: ["Ya no necesito el servicio", "No puedo llegar a esa hora", "Encontré otra opción", "El precio no me convenció", "Otro"],
  empresa: ["La unidad no estará disponible", "Cambió la ruta u operación", "Ya se atendió en otro lugar", "Se agendó por error", "Otro"],
  taller: ["Falla de equipo o elevador", "Faltan refacciones", "No hay personal disponible", "Cierre imprevisto del taller", "Otro"],
};

/** Campos del motivo dentro de un formulario de cancelación. El servidor los junta con `motivoDe`. */
export function CamposMotivo({ rol }: { rol: Rol }) {
  return (
    <fieldset className="mb-3">
      <legend className="mb-2 text-[14px] font-semibold text-ink">¿Por qué cancelas?</legend>
      <div className="space-y-1.5">
        {MOTIVOS[rol].map((m) => (
          <label key={m} className="flex cursor-pointer items-center gap-3 rounded-lg border border-line bg-card px-3.5 py-3 text-[15px] has-[:checked]:border-ink has-[:checked]:font-semibold">
            <input type="radio" name="motivo_opcion" value={m} required className="h-4 w-4 accent-[#0E1726]" />
            {m}
          </label>
        ))}
      </div>
      <textarea name="motivo_detalle" rows={2} maxLength={400} placeholder="Detalle (obligatorio si eliges “Otro”)" className={`${input} mt-2 h-auto py-2.5`} />
      <p className="mt-1 text-[12px] text-muted">{rol === "taller" ? "El cliente verá este motivo." : "El taller verá este motivo."}</p>
    </fieldset>
  );
}

/** Junta opción + detalle. Devuelve null si falta algo. */
export function motivoDe(form: FormData): string | null {
  const opcion = String(form.get("motivo_opcion") ?? "").trim();
  const detalle = String(form.get("motivo_detalle") ?? "").trim().slice(0, 400);
  if (!opcion) return null;
  if (opcion === "Otro") return detalle.length >= 5 ? detalle : null;
  return detalle ? `${opcion} — ${detalle}` : opcion;
}

/* ---------- Qué pasó con una cita cancelada: quién, por qué y qué pasa con el dinero ---------- */
type Pen = { target: string; amount: number | string };

export function CancelacionInfo({ c, penal, vista, reagendar, sinPago }: {
  c: { status: string; price: number; cancelled_by: string | null; cancel_reason: string | null; cancelled_at: string | null };
  penal: Pen[] | null;
  vista: Rol;
  reagendar?: string;
  /** La cita se canceló antes de pagarse: no hubo cobro ni devolución. */
  sinPago?: boolean;
}) {
  if (c.status !== "cancelada") return null;
  const quien = c.cancelled_by;
  const pTaller = (penal ?? []).find((p) => p.target === "taller");
  const pCliente = (penal ?? []).find((p) => p.target !== "taller");
  const titulo =
    quien === "taller" ? (vista === "taller" ? "Cancelaste esta cita" : "El taller canceló la cita")
    : quien === "sistema" ? "El apartado venció"
    : quien === "tallerix" ? "Tallerix resolvió la disputa a favor del cliente"
    : vista === "taller" ? (quien === "empresa" ? "La empresa canceló la cita" : "El cliente canceló la cita")
    : vista === "empresa" ? "Tu empresa canceló la cita" : "Cancelaste esta cita";

  let dinero: React.ReactNode = null;
  if (sinPago && quien !== "taller") dinero = <>No se había pagado, así que no se cobró nada.</>;
  else if (quien === "sistema") dinero = <>No se completó el pago, así que no se cobró nada.</>;
  else if (quien === "taller") {
    dinero = vista === "taller"
      ? (pTaller ? <>Por cancelar con menos de 24 h se te descuentan <b>{pesos(pTaller.amount)}</b> (10%) del siguiente pago.</> : <>Sin penalización: cancelaste con más de 24 h.</>)
      : <>Te devolvemos el <b>100% ({pesos(c.price)})</b>{pTaller ? <> y te abonamos <b>{pesos(Number(pTaller.amount) / 2)}</b> de compensación</> : null}.</>;
  } else if (quien === "tallerix") dinero = vista === "taller" ? <>El pago se devolvió completo al cliente.</> : <>Te devolvemos el <b>100% ({pesos(c.price)})</b>.</>;
  else if (pCliente) {
    const pen = Number(pCliente.amount);
    dinero = vista === "taller"
      ? <>Canceló con menos de 24 h: te toca <b>{pesos(pen / 2)}</b> de compensación.</>
      : <>Con menos de 24 h se cobró <b>{pesos(pen)}</b> (10%). Te devolvemos <b>{pesos(c.price - pen)}</b>.</>;
  } else if (c.cancelled_by) dinero = vista === "taller" ? <>Canceló con más de 24 h: sin cargo.</> : <>Sin costo: se devuelve el <b>100% ({pesos(c.price)})</b>.</>;

  return (
    <Tarjeta className="mt-3 border-line">
      <p className="text-[16px] font-bold text-ink">{titulo}</p>
      {c.cancelled_at && <p className="text-[13px] text-muted">{fechaHora(c.cancelled_at)}</p>}
      {c.cancel_reason && <p className="mt-2 text-[15px] text-ink-2"><span className="text-muted">Motivo: </span>{c.cancel_reason}</p>}
      {dinero && <p className="mt-2 text-[14px] text-ink-2">{dinero}</p>}
      {reagendar && <Link href={reagendar} className="mt-3 inline-block text-[14px] font-bold text-link underline">Agendar de nuevo →</Link>}
    </Tarjeta>
  );
}

/* ---------- Disputa: lo ven las dos partes y Tallerix, con la versión de cada uno ---------- */
export type Disputa = {
  reason: string; status: string; created_at: string;
  resolution: { decision?: string; reembolso?: number; nota?: string | null } | null;
  workshop_response: string | null; workshop_responded_at: string | null;
} | null;

const DECISION: Record<string, string> = {
  cliente: "a favor del cliente: se devuelve el 100%",
  taller: "a favor del taller: se libera el pago",
  parcial: "con reembolso parcial",
};

export function DisputaInfo({ d, vista, responder, citaId }: { d: Disputa; vista: Rol; responder?: (f: FormData) => Promise<void>; citaId: string }) {
  if (!d) return null;
  const abierta = d.status === "abierta";
  const r = d.resolution;
  return (
    <Tarjeta className={`mt-4 ${abierta ? "border-err-b" : "border-line"}`}>
      <p className={`text-[16px] font-bold ${abierta ? "text-err-ink" : "text-ink"}`}>{abierta ? "Disputa en revisión" : "Disputa resuelta"}</p>
      <p className="text-[13px] text-muted">Abierta el {fechaHora(d.created_at)}</p>

      <p className="mt-3 text-[12px] font-semibold uppercase tracking-wide text-muted">{vista === "taller" ? "Lo que reporta el cliente" : "Lo que reportaste"}</p>
      <p className="text-[15px] text-ink-2">{d.reason}</p>

      <p className="mt-3 text-[12px] font-semibold uppercase tracking-wide text-muted">{vista === "taller" ? "Tu respuesta" : "Respuesta del taller"}</p>
      {d.workshop_response ? (
        <p className="text-[15px] text-ink-2">{d.workshop_response}<span className="block text-[12px] text-muted">{d.workshop_responded_at ? fechaHora(d.workshop_responded_at) : ""}</span></p>
      ) : (
        <p className="text-[14px] text-muted">{vista === "taller" ? "Aún no respondes." : "El taller todavía no responde."}</p>
      )}

      {vista === "taller" && abierta && responder && (
        <form action={responder} className="mt-3">
          <input type="hidden" name="cita" value={citaId} />
          <textarea name="respuesta" required minLength={10} maxLength={2000} rows={3} defaultValue={d.workshop_response ?? ""}
            placeholder="Cuenta tu versión: qué hiciste, qué revisaste y qué propones." className={`${input} h-auto py-2.5`} />
          <Boton type="submit" variante="secundario" className="mt-2">{d.workshop_response ? "Actualizar mi respuesta" : "Enviar mi respuesta"}</Boton>
        </form>
      )}

      {abierta ? (
        <p className="mt-3 rounded-lg bg-err-l px-3 py-2.5 text-[13px] text-err-ink">
          El pago sigue retenido. Tallerix revisa las dos versiones y las fotos, y decide. Las dos partes ven lo mismo.
        </p>
      ) : r?.decision ? (
        <p className="mt-3 text-[14px] text-ink-2">
          Tallerix resolvió {DECISION[r.decision] ?? r.decision}{r.decision === "parcial" && r.reembolso ? ` (${pesos(r.reembolso)} de vuelta al cliente)` : ""}.
          {r.nota ? <span className="mt-1 block text-muted">Motivo de la decisión: {r.nota}</span> : null}
        </p>
      ) : null}
    </Tarjeta>
  );
}
