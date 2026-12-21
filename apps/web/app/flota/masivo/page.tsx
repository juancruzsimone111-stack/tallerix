import Link from "next/link";
import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { agendarMasivo } from "../actions";
import { ShellFlota } from "../shell";

/** Citas masivas: el gestor agenda varias unidades a la vez; cada conductor la ve en su app y recibe un correo. */
export default async function Masivo({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string; catalogo?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: vehiculos }, { data: catalogo }, { data: w }] = await Promise.all([
    db().from("vehicles").select("id, fleet_code, brand, model, plate, driver_profile_id").eq("company_id", empresa.id).is("archived_at", null).order("fleet_code"),
    db().from("service_catalog").select("id, code, name, category").is("workshop_id", null).order("category").order("name"),
    db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle(),
  ]);
  const cat = (catalogo ?? []).find((c) => c.code === q.catalogo);
  const { data: talleres } = cat ? await db().from("workshop_services").select("id, price, duration_min, workshops!inner(name, status)").eq("catalog_id", cat.id).eq("active", true).eq("workshops.status", "activo") : { data: [] };
  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/citas" titulo="Citas masivas" sub={`Saldo disponible ${pesos(Number(w?.balance ?? 0) - Number(w?.frozen ?? 0))}`}
      acciones={<Link href="/flota/citas" className={btn2}>← Órdenes</Link>}>
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        <Panel titulo="1. Servicio">
          <form method="get" className="space-y-3">
            <select name="catalogo" defaultValue={q.catalogo ?? ""} className={campo} required>
              <option value="">Elige el servicio (ej. verificación)</option>
              {(catalogo ?? []).map((c) => <option key={c.code} value={c.code}>{c.category} · {c.name}</option>)}
            </select>
            <button className={btn2}>Ver talleres</button>
          </form>
        </Panel>
        {cat && (
          <Panel titulo="2. Taller, fecha y unidades">
            <form action={agendarMasivo} className="space-y-4">
              <select name="servicio" required className={campo}>
                {((talleres ?? []) as unknown as { id: string; price: number; duration_min: number; workshops: { name: string } }[]).map((t) => (
                  <option key={t.id} value={t.id}>{t.workshops.name} · {pesos(Number(t.price))} · {t.duration_min} min</option>
                ))}
              </select>
              <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">A partir del día</span><input type="date" name="fecha" min={hoy} defaultValue={hoy} required className={campo} /></label>
              <fieldset>
                <legend className="mb-2 text-[13px] font-bold text-ink-2">Unidades ({(vehiculos ?? []).length})</legend>
                <div className="grid max-h-80 gap-1 overflow-y-auto rounded-xl border border-line p-2 sm:grid-cols-2">
                  {(vehiculos ?? []).map((v) => (
                    <label key={v.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[14px] hover:bg-surf">
                      <input type="checkbox" name="vehiculos" value={v.id} className="h-4 w-4 accent-[#0E1726]" />
                      {v.fleet_code ? `Unidad ${v.fleet_code} · ` : ""}{v.brand} {v.model}{v.plate ? ` · ${v.plate}` : ""}{!v.driver_profile_id && <span className="text-[12px] text-muted"> (sin conductor)</span>}
                    </label>
                  ))}
                </div>
              </fieldset>
              <p className="text-[13px] text-muted">Asignamos a cada unidad el primer horario libre desde ese día (hasta 3 semanas). Cada cita se aparta del saldo, queda aprobada por ti y el conductor recibe un correo con su horario.</p>
              <BotonEnvio enviando="Agendando…">Agendar unidades seleccionadas</BotonEnvio>
            </form>
          </Panel>
        )}
      </div>
    </ShellFlota>
  );
}
