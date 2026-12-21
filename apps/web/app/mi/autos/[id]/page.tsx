import Link from "next/link";
import { notFound } from "next/navigation";
import { Aviso, Boton, Campo, Pantalla, Tarjeta, Titulo, Vacio, input, navParticular } from "@/components/app";
import { db } from "@/lib/db";
import { fechaCorta, proximaVerificacion } from "@/lib/garaje";
import { requiereParticular } from "@/lib/sesion";
import { agregarRecordatorio, completarRecordatorio, guardarDatosAuto } from "../../actions";

type Prox = { code: string; nombre: string; ultimo: string | null; vence: string; vence_km: number | null; urgencia: "vencido" | "pronto" | "al_dia"; motivo: string };
const TIPO: Record<string, string> = { verificacion: "Verificación", refrendo: "Tenencia / refrendo", seguro: "Seguro", servicio: "Servicio", licencia: "Licencia", otro: "Otro" };
const TONO = { vencido: "border-err-b bg-err-l text-err-ink", pronto: "border-warn-b bg-warn-l text-warn-ink", al_dia: "border-line bg-surf text-muted" } as const;
const TXT = { vencido: "Vencido", pronto: "Pronto", al_dia: "Al día" } as const;

export default async function DetalleVehiculo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; e?: string }> }) {
  const u = await requiereParticular();
  const { id } = await params;
  const { ok, e } = await searchParams;
  const { data: a } = await db().from("vehicles").select("id, brand, model, year, plate, vin, mileage_km, insurance_until").eq("id", id).eq("owner_profile_id", u.id).is("company_id", null).maybeSingle();
  if (!a) notFound();
  const [{ data: prox }, { data: recs }, { data: hist }] = await Promise.all([
    db().rpc("proximos_servicios", { p_vehicle: a.id }),
    db().from("vehicle_reminders").select("id, kind, due_date, note").eq("vehicle_id", a.id).is("done_at", null).order("due_date"),
    db().from("bookings").select("id, created_at, scheduled_at, checkin_at, completed_at, approved_at, price, workshops(name), workshop_services(service_catalog(name))").eq("vehicle_id", a.id).eq("status", "aprobada").order("approved_at", { ascending: false }).limit(20),
  ]);
  const servicios = ((prox ?? []) as Prox[]).filter((p) => p.urgencia !== "al_dia").slice(0, 4);
  const ver = proximaVerificacion(a.plate);
  const hoy = new Date().toISOString().slice(0, 10);

  return (
    <Pantalla titulo={`${a.brand} ${a.model}`} sub={`${a.year}${a.plate ? ` · ${a.plate}` : ""}${a.mileage_km ? ` · ${Number(a.mileage_km).toLocaleString("es-MX")} km` : ""}`} nav={navParticular} activo="/mi/autos" atras="/mi/autos">
      <Aviso error={e} ok={ok} />

      <Titulo>Lo que toca</Titulo>
      <div className="space-y-2">
        {ver && (
          <Tarjeta className={ver.enCurso ? "border-senal" : ""}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <b className="block text-[15px]">Verificación vehicular</b>
                <span className="text-[13px] text-muted">Placa terminación {ver.digito} · {ver.enCurso ? "periodo en curso" : "próximo periodo"}</span>
              </div>
              <span className="whitespace-nowrap text-[12.5px] text-ink-2">{fechaCorta(ver.inicio)} – {fechaCorta(ver.fin)}</span>
            </div>
            <Link href={`/mi/talleres?servicio=VER-CDMX&auto=${a.id}`} className="mt-3 inline-block text-[14px] font-semibold underline underline-offset-4">Agendar verificación con precio cerrado</Link>
          </Tarjeta>
        )}
        {servicios.map((s) => (
          <Tarjeta key={s.code}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <b className="block text-[15px]">{s.nombre}</b>
                <span className="text-[13px] text-muted">{s.vence_km ? `A los ${s.vence_km.toLocaleString("es-MX")} km o ` : ""}antes del {fechaCorta(s.vence)}</span>
              </div>
              <span className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${TONO[s.urgencia]}`}>{TXT[s.urgencia]}</span>
            </div>
            <Link href={`/mi/talleres?servicio=${s.code}&auto=${a.id}`} className="mt-3 inline-block text-[14px] font-semibold underline underline-offset-4">Ver talleres y precios</Link>
          </Tarjeta>
        ))}
        {(recs ?? []).map((r) => (
          <Tarjeta key={r.id}>
            <div className="flex items-start justify-between gap-3">
              <div><b className="block text-[15px]">{TIPO[r.kind]}</b>{r.note && <span className="text-[13px] text-muted">{r.note}</span>}</div>
              <span className={`whitespace-nowrap text-[12.5px] ${r.due_date < hoy ? "text-err-ink" : "text-ink-2"}`}>{fechaCorta(r.due_date)}</span>
            </div>
            <form action={completarRecordatorio} className="mt-2"><input type="hidden" name="auto" value={a.id} /><input type="hidden" name="id" value={r.id} /><button className="text-[13px] font-semibold text-muted underline underline-offset-4">Ya lo hice</button></form>
          </Tarjeta>
        ))}
        {!ver && !servicios.length && !(recs ?? []).length && <Vacio>Todo al día. Te avisamos por correo cuando algo se acerque.</Vacio>}
      </div>

      <Titulo>Agregar recordatorio</Titulo>
      <form action={agregarRecordatorio} className="rounded-xl border border-line bg-card p-4">
        <input type="hidden" name="auto" value={a.id} />
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Qué">
            <select name="tipo" className={input} defaultValue="seguro">
              {Object.entries(TIPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Campo>
          <Campo label="Vence"><input type="date" name="fecha" required min={hoy} className={input} /></Campo>
        </div>
        <Campo label="Nota (opcional)"><input name="nota" maxLength={120} className={input} placeholder="Ej. póliza con Qualitas" /></Campo>
        <Boton type="submit" variante="secundario">Guardar recordatorio</Boton>
      </form>

      <Titulo>Datos del auto</Titulo>
      <form action={guardarDatosAuto} className="rounded-xl border border-line bg-card p-4">
        <input type="hidden" name="auto" value={a.id} />
        <div className="grid grid-cols-2 gap-3">
          <Campo label="Kilometraje actual"><input name="km" type="number" min={0} defaultValue={a.mileage_km ?? ""} className={`${input} cifra`} /></Campo>
          <Campo label="Placas"><input name="placas" maxLength={12} defaultValue={a.plate ?? ""} className={`${input} cifra uppercase`} /></Campo>
        </div>
        <Boton type="submit" variante="secundario">Actualizar</Boton>
      </form>

      <Titulo>Historial en Tallerix</Titulo>
      {(hist ?? []).length === 0 ? <Vacio>Aún no hay servicios aprobados para este auto.</Vacio> : (
        <div className="rounded-xl border border-line bg-card">
          {(hist ?? []).map((h, i) => {
            const r = h as unknown as { id: string; created_at: string; scheduled_at: string; checkin_at: string | null; completed_at: string | null; approved_at: string; price: number; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null };
            const pasos: [string, string | null][] = [["Agendada", r.created_at], ["Cita", r.scheduled_at], ["Llegada", r.checkin_at], ["Terminada", r.completed_at], ["Aprobada", r.approved_at]];
            return (
              <Link key={r.id} href={`/mi/citas/${r.id}`} className={`block px-4 py-3 ${i ? "border-t border-line" : ""}`}>
                <span className="flex items-start justify-between gap-3">
                  <span><b className="block text-[14.5px]">{r.workshop_services?.service_catalog?.name}</b><span className="text-[12.5px] text-muted">{r.workshops?.name}</span></span>
                  <span className="cifra whitespace-nowrap text-[14px]">{new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(r.price))}</span>
                </span>
                <span className="mt-2 grid grid-cols-5 gap-1 text-center">
                  {pasos.map(([t, f]) => (
                    <span key={t} className="rounded-md bg-surf px-1 py-1"><span className="block text-[10.5px] uppercase tracking-wide text-muted">{t}</span><span className="block whitespace-nowrap text-[11.5px]">{f ? fechaCorta(f) : "—"}</span></span>
                  ))}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </Pantalla>
  );
}
