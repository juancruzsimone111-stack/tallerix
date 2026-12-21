import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, Tabla, btn2, btnPeligro, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { borrarCentro, guardarCentro } from "../actions";
import { ShellFlota } from "../shell";

export default async function Centros({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  const [{ data: centros }, { data: vehiculos }, { data: citas }] = await Promise.all([
    db().from("cost_centers").select("id, name, monthly_budget, description").eq("company_id", empresa.id).order("name"),
    db().from("vehicles").select("cost_center_id").eq("company_id", empresa.id).is("archived_at", null),
    db().from("bookings").select("price, status, approved_at, scheduled_at, cost_center_id, vehicles(cost_center_id)").eq("company_id", empresa.id).in("status", ["aprobada", "confirmada", "en_taller", "en_proceso", "terminada"]),
  ]);
  type C = { price: number; status: string; approved_at: string | null; scheduled_at: string; cost_center_id: string | null; vehicles: { cost_center_id: string | null } | null };
  const deCentro = (id: string) => ((citas ?? []) as unknown as C[]).filter((c) => (c.cost_center_id ?? c.vehicles?.cost_center_id) === id);
  const mes = (id: string) => deCentro(id).filter((c) => c.status === "aprobada" && c.approved_at && new Date(c.approved_at) >= inicioMes).reduce((s, c) => s + Number(c.price), 0);
  const comprometido = (id: string) => deCentro(id).filter((c) => c.status !== "aprobada" && new Date(c.scheduled_at) >= inicioMes).reduce((s, c) => s + Number(c.price), 0);
  const historico = (id: string) => deCentro(id).filter((c) => c.status === "aprobada").reduce((s, c) => s + Number(c.price), 0);

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/centros" titulo="Centros de costo" sub="Reparte el gasto por área, sucursal o cliente y controla su presupuesto mensual">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Tabla fija columnas={["Centro", "Vehículos", "Presupuesto mensual", "Consumo del mes", "Comprometido", "Histórico", ""]} vacio={!centros?.length}
          mensajeVacio={<div className="mx-auto max-w-md text-left"><p className="font-semibold text-ink">¿Para qué sirven?</p><p className="mt-1">Un centro de costo agrupa vehículos (ej. “CEDIS Vallejo”, “Ventas Norte”). Cada servicio se carga al centro de su vehículo y ves cuánto gasta cada área contra su presupuesto.</p><ol className="mt-2 list-decimal pl-5"><li>Crea el centro a la derecha con su presupuesto mensual.</li><li>En Vehículos, asigna cada unidad a su centro (o hazlo en la carga masiva por Excel).</li><li>Revisa el consumo aquí y en el tablero.</li></ol></div>}>
          {(centros ?? []).map((c) => {
            const usado = mes(c.id);
            const pres = Number(c.monthly_budget ?? 0);
            const pct = pres ? Math.round((usado / pres) * 100) : 0;
            return (
              <tr key={c.id}>
                <td className={td}>
                  <form action={guardarCentro} id={`c-${c.id}`} className="space-y-1"><input type="hidden" name="id" value={c.id} />
                    <input name="nombre" defaultValue={c.name} className={`${campo} max-w-60`} />
                    <input name="descripcion" defaultValue={c.description ?? ""} placeholder="Descripción (opcional)" className={`${campo} max-w-60 text-[13px]`} />
                  </form>
                </td>
                <td className={td}>{(vehiculos ?? []).filter((v) => v.cost_center_id === c.id).length}</td>
                <td className={td}><input form={`c-${c.id}`} name="presupuesto" inputMode="decimal" defaultValue={pres || ""} placeholder="Sin tope" className={`${campo} w-32`} /></td>
                <td className={td}>
                  <span className="cifra">{pesos(usado)}</span>
                  {pres > 0 && <span className={`mt-1 block h-1.5 w-28 rounded-full bg-line`}><span className={`block h-1.5 rounded-full ${pct >= 100 ? "bg-err" : pct >= 80 ? "bg-senal" : "bg-ok"}`} style={{ width: `${Math.min(100, pct)}%` }} /></span>}
                  {pres > 0 && <span className="text-[12px] text-muted">{pct}% del presupuesto</span>}
                </td>
                <td className={`${td} cifra`}>{pesos(comprometido(c.id))}</td>
                <td className={`${td} cifra`}>{pesos(historico(c.id))}</td>
                <td className={td}><div className="flex gap-2"><button form={`c-${c.id}`} className={btn2}>Guardar</button><form action={borrarCentro}><input type="hidden" name="id" value={c.id} /><button className={btnPeligro}>Borrar</button></form></div></td>
              </tr>
            );
          })}
        </Tabla>
        <Panel titulo="Nuevo centro de costo">
          <form action={guardarCentro} className="space-y-3">
            <input name="nombre" required minLength={2} placeholder="Ej. CEDIS Vallejo" className={campo} />
            <input name="presupuesto" inputMode="decimal" placeholder="Presupuesto mensual (opcional)" className={campo} />
            <input name="descripcion" placeholder="Descripción (opcional)" className={campo} />
            <BotonEnvio enviando="Creando…">Crear</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellFlota>
  );
}
