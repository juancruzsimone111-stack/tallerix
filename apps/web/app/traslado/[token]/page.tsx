import { notFound } from "next/navigation";
import { Aviso, Boton, Tarjeta, Titulo, fechaHora, input } from "@/components/app";
import { Logotipo } from "@/components/marca";
import { CodigoQR } from "@/components/qr";
import { FotosComprimidas } from "@/components/fotos-comprimidas";
import { FotosTraslado } from "@/components/traslado";
import { db } from "@/lib/db";
import { enlaceComoLlegar } from "@/lib/mapas";
import { ESTADO_TRASLADO, SIGUIENTE, type Traslado } from "@/lib/traslados";
import { avanzarPorEnlace } from "../actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Traslado · Tallerix", robots: { index: false, follow: false } };

const OKS: Record<string, string> = { avance: "Listo, quedó registrado. Quien pidió el traslado ya lo ve." };

type B = { scheduled_at: string; qr_code: string; status: string; workshops: { name: string; address: string; lat: number | null; lng: number | null; phone: string | null } | null;
  vehicles: { brand: string; model: string; plate: string | null; fleet_code: string | null } | null; workshop_services: { service_catalog: { name: string } | null } | null };

export default async function TrasladoPublico({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const { token } = await params;
  const { ok, e } = await searchParams;
  if (!/^[\w-]{8,40}$/.test(token)) notFound();
  const { data } = await db().from("vehicle_transfers")
    .select("*, bookings(scheduled_at, qr_code, status, workshops(name, address, lat, lng, phone), vehicles(brand, model, plate, fleet_code), workshop_services(service_catalog(name)))")
    .eq("token", token).neq("status", "cancelado").maybeSingle();
  if (!data) notFound();
  const t = data as Traslado & { bookings: B };
  const b = t.bookings;
  const w = b.workshops;
  const vehiculo = b.vehicles ? `${b.vehicles.fleet_code ? `Unidad ${b.vehicles.fleet_code} · ` : ""}${b.vehicles.brand} ${b.vehicles.model}${b.vehicles.plate ? ` · ${b.vehicles.plate}` : ""}` : "Vehículo";
  const paso = SIGUIENTE[t.status];
  const ida = t.leg === "ida";
  return (
    <main className="mx-auto min-h-dvh max-w-md bg-surf px-4 pb-16 pt-6">
      <Logotipo alto={22} className="text-ink" />
      <h1 className="mt-6 text-[26px] font-semibold tracking-tight">{ida ? "Llevas este vehículo al taller" : "Regresas este vehículo"}</h1>
      <p className="text-[15px] text-ink-2">{vehiculo}</p>
      <Aviso error={e} ok={ok ? OKS[ok] : undefined} />
      <Tarjeta className="mt-4">
        <dl className="grid grid-cols-[96px_1fr] gap-y-1.5 text-[14px]">
          <dt className="text-muted">Cita</dt><dd><b>{fechaHora(b.scheduled_at)}</b></dd>
          <dt className="text-muted">Servicio</dt><dd>{b.workshop_services?.service_catalog?.name ?? "—"}</dd>
          <dt className="text-muted">Taller</dt><dd>{w?.name}<br /><span className="text-muted">{w?.address}</span></dd>
          {t.pickup_address && <><dt className="text-muted">Recoges en</dt><dd>{t.pickup_address}</dd></>}
          {t.dropoff_address && <><dt className="text-muted">Entregas en</dt><dd>{t.dropoff_address}</dd></>}
          {t.pickup_at && <><dt className="text-muted">Hora</dt><dd>{fechaHora(t.pickup_at)}</dd></>}
          {t.notes && <><dt className="text-muted">Notas</dt><dd>{t.notes}</dd></>}
          <dt className="text-muted">Estado</dt><dd className="font-semibold">{ESTADO_TRASLADO[t.status]}</dd>
        </dl>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={enlaceComoLlegar(w?.lat ?? null, w?.lng ?? null, w?.address ?? "")} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold">📍 Cómo llegar al taller</a>
          {w?.phone && <a href={`tel:${w.phone}`} className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[14px] font-semibold">Llamar al taller</a>}
        </div>
      </Tarjeta>

      {ida && b.status === "confirmada" && (
        <>
          <Titulo>Código de llegada</Titulo>
          <Tarjeta className="text-center">
            <CodigoQR codigo={b.qr_code} size={170} />
            <p className="cifra mt-3 text-[24px] font-medium tracking-[0.25em]">{b.qr_code}</p>
            <p className="mt-1 text-[13.5px] text-muted">Muéstralo en recepción al llegar.</p>
          </Tarjeta>
        </>
      )}

      {paso && (
        <form action={avanzarPorEnlace} className="mt-5 space-y-3">
          <input type="hidden" name="token" value={token} /><input type="hidden" name="estado" value={paso.estado} />
          {paso.estado === "recogido" && (
            <div className="grid grid-cols-2 gap-2">
              <input name="km" inputMode="numeric" placeholder="Kilometraje" className={input} />
              <select name="gasolina" className={input} defaultValue=""><option value="">Gasolina</option><option>Reserva</option><option>1/4</option><option>1/2</option><option>3/4</option><option>Lleno</option></select>
            </div>
          )}
          {t.pin && (paso.estado === "recogido" || paso.estado === "entregado") && (
            <input name="pin" required inputMode="numeric" maxLength={4} placeholder={paso.estado === "recogido" ? "PIN que te da quien entrega el auto" : "PIN que te da quien recibe el auto"} className={`${input} cifra tracking-[0.3em]`} />
          )}
          {paso.estado === "recogido" && (
            <label className="block text-[14px] font-semibold">Foto de tu identificación (INE o licencia)
              <input type="file" name="identificacion" accept="image/*" capture="environment" required className="mt-1 block w-full text-[14px]" /></label>
          )}
          {(paso.estado === "recogido" || paso.estado === "entregado") && <FotosComprimidas etiqueta={paso.estado === "recogido" ? "Fotos del vehículo al recogerlo" : "Fotos del vehículo al entregarlo"} />}
          <Boton className="w-full">{paso.texto}</Boton>
          <p className="text-center text-[12.5px] text-muted">Las fotos protegen a quien lleva el vehículo: quedan como evidencia del estado en que lo recibiste y lo entregaste.</p>
        </form>
      )}
      {t.status === "entregado" && <p className="mt-6 text-center text-[15px] font-semibold text-ok-ink">Traslado terminado. Gracias.</p>}
      <FotosTraslado t={t} />
    </main>
  );
}
