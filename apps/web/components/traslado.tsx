import { Boton, Tarjeta, Titulo, fechaHora, input } from "@/components/app";
import { BotonConfirmar } from "@/components/confirmar";
import { FotosComprimidas } from "@/components/fotos-comprimidas";
import { urlsFirmadas } from "@/lib/archivos";
import { ESTADO_TRASLADO, MODO, MODO_CORTO, SIGUIENTE, enlaceTraslado, enlaceWhatsApp, type Traslado } from "@/lib/traslados";
import { asignarTraslado, avanzarPorTaller, quitarTraslado } from "@/app/traslado/actions";

const TRAMO = { ida: "Ida al taller", vuelta: "Regreso del vehículo" } as const;

export async function FotosTraslado({ t }: { t: Traslado }) {
  const rutas = [...t.photos_pickup, ...t.photos_delivery];
  if (!rutas.length) return null;
  const urls = await urlsFirmadas("evidencias", rutas);
  return (
    <div className="mt-2 grid grid-cols-4 gap-1.5">
      {rutas.map((r) => urls[r] && <a key={r} href={urls[r]} target="_blank" rel="noreferrer"><img src={urls[r]} alt="Foto del traslado" className="aspect-square w-full rounded-lg object-cover" /></a>)}
    </div>
  );
}

function Resumen({ t }: { t: Traslado }) {
  return (
    <dl className="mt-2 grid grid-cols-[110px_1fr] gap-y-1 text-[13.5px]">
      <dt className="text-muted">Quién</dt><dd>{MODO_CORTO[t.mode]}{t.driver_name ? ` · ${t.driver_name}` : ""}</dd>
      {t.driver_phone && <><dt className="text-muted">Teléfono</dt><dd><a href={`tel:${t.driver_phone}`} className="text-link">{t.driver_phone}</a></dd></>}
      {(t.pickup_address || t.dropoff_address) && <><dt className="text-muted">{t.leg === "ida" ? "Recoge en" : "Entrega en"}</dt><dd>{t.pickup_address ?? t.dropoff_address}</dd></>}
      {t.pickup_at && <><dt className="text-muted">Hora</dt><dd>{fechaHora(t.pickup_at)}</dd></>}
      <dt className="text-muted">Estado</dt><dd className="font-semibold">{ESTADO_TRASLADO[t.status]}</dd>
      {t.pin && t.status !== "entregado" && <><dt className="text-muted">PIN de entrega</dt><dd><b className="cifra text-[16px] tracking-[0.2em]">{t.pin}</b> <span className="text-muted">· dáselo a quien lleva el auto solo cuando lo tengas enfrente</span></dd></>}
      {t.odometer_pickup != null && <><dt className="text-muted">Kilometraje</dt><dd className="cifra">{t.odometer_pickup.toLocaleString("es-MX")} km{t.fuel_pickup ? ` · gasolina ${t.fuel_pickup}` : ""}</dd></>}
      {t.notes && <><dt className="text-muted">Notas</dt><dd>{t.notes}</dd></>}
    </dl>
  );
}

/** Empresa y particular: quién lleva (ida) y quién regresa (vuelta) el vehículo. */
export async function TrasladosCliente({ citaId, origen, traslados, vehiculo, fecha, editable }: {
  citaId: string; origen: "empresa" | "mi"; traslados: Traslado[]; vehiculo: string; fecha: string; editable: boolean;
}) {
  return (
    <>
      <Titulo>Traslado del vehículo</Titulo>
      {(["ida", "vuelta"] as const).map((leg) => {
        const t = traslados.find((x) => x.leg === leg && x.status !== "cancelado");
        return (
          <Tarjeta key={leg} className="mt-2">
            <p className="text-[15px] font-semibold">{TRAMO[leg]}</p>
            {t ? (
              <>
                <Resumen t={t} />
                <FotosTraslado t={t} />
                {t.mode === "externo" && t.token && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.driver_phone && <a href={enlaceWhatsApp(t, vehiculo, fecha)!} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full bg-ind px-4 text-[14px] font-semibold text-white">Mandar por WhatsApp</a>}
                    <a href={enlaceTraslado(t.token)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold">Ver enlace del trasladista</a>
                  </div>
                )}
                {editable && t.status === "programado" && (
                  <form action={quitarTraslado} className="mt-3">
                    <input type="hidden" name="traslado" value={t.id} /><input type="hidden" name="origen" value={origen} />
                    <BotonConfirmar titulo="¿Quitar este traslado?" confirmar="Sí, quitar" mensaje={t.mode === "externo" ? "El enlace del trasladista deja de funcionar." : "Puedes asignar otro después."}>Cambiar o quitar</BotonConfirmar>
                  </form>
                )}
              </>
            ) : editable ? (
              <details className="mt-1">
                <summary className="cursor-pointer list-none text-[14px] font-semibold text-link">{leg === "ida" ? "¿Quién lleva el vehículo al taller?" : "¿Quién lo regresa?"} →</summary>
                <form action={asignarTraslado} className="mt-3 space-y-3">
                  <input type="hidden" name="cita" value={citaId} /><input type="hidden" name="origen" value={origen} /><input type="hidden" name="leg" value={leg} />
                  <fieldset className="space-y-2">
                    {(["conductor", "externo", "taller"] as const).map((m) => (
                      <label key={m} className="flex items-start gap-2 text-[14px]"><input type="radio" name="mode" value={m} required defaultChecked={m === "conductor"} className="mt-1" /> {MODO[m]}</label>
                    ))}
                    <p className="flex items-start gap-2 text-[14px] text-faint"><input type="radio" disabled className="mt-1" /> Trasladista de la red Tallerix (próximamente)</p>
                  </fieldset>
                  <input name="nombre" placeholder="Nombre de quien lo lleva (si es externo)" className={input} />
                  <div className="grid grid-cols-2 gap-2">
                    <input name="telefono" inputMode="tel" placeholder="Celular (WhatsApp)" className={input} />
                    <input name="correo" type="email" placeholder="Correo (opcional)" className={input} />
                  </div>
                  <input name="direccion" placeholder={leg === "ida" ? "Dónde se recoge (obligatorio si pasa el taller)" : "Dónde se entrega"} className={input} />
                  <label className="block text-[13px] text-muted">Hora de recogida (opcional)<input name="hora" type="datetime-local" className={input} /></label>
                  <textarea name="notas" rows={2} placeholder="Notas: llaves, contacto en recepción, horario del corporativo…" className={`${input} h-auto py-2`} />
                  <Boton className="w-full">Guardar traslado</Boton>
                  <p className="text-[12.5px] text-muted">Si es externo, le llega un enlace con la dirección, el código de llegada y dónde subir fotos del vehículo. No necesita cuenta.</p>
                </form>
              </details>
            ) : (
              <p className="mt-1 text-[13.5px] text-muted">Sin traslado asignado.</p>
            )}
          </Tarjeta>
        );
      })}
    </>
  );
}

/** Taller: ve quién trae el vehículo; si le toca recogerlo, avanza el traslado. */
export async function TrasladosTaller({ traslados }: { traslados: Traslado[] }) {
  const activos = traslados.filter((t) => t.status !== "cancelado");
  if (!activos.length) return null;
  return (
    <>
      <Titulo>Traslado del vehículo</Titulo>
      {activos.map((t) => {
        const paso = SIGUIENTE[t.status];
        return (
          <Tarjeta key={t.id} className="mt-2">
            <p className="text-[15px] font-semibold">{TRAMO[t.leg]}</p>
            <Resumen t={t} />
            <FotosTraslado t={t} />
            {t.mode === "taller" && paso && (
              <form action={avanzarPorTaller} className="mt-3 space-y-3">
                <input type="hidden" name="traslado" value={t.id} /><input type="hidden" name="estado" value={paso.estado} />
                {paso.estado === "recogido" && (
                  <div className="grid grid-cols-2 gap-2">
                    <input name="km" inputMode="numeric" placeholder="Kilometraje" className={input} />
                    <select name="gasolina" className={input} defaultValue=""><option value="">Gasolina</option><option>Reserva</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Lleno</option></select>
                  </div>
                )}
                {(paso.estado === "recogido" || paso.estado === "entregado") && <FotosComprimidas etiqueta={paso.estado === "recogido" ? "Fotos al recoger" : "Fotos al entregar"} />}
                <Boton className="w-full">{paso.texto}</Boton>
              </form>
            )}
          </Tarjeta>
        );
      })}
    </>
  );
}
