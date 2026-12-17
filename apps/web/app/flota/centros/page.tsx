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
  const [{ data: centros }, { data: vehiculos }, { data: citas }] = await Promise.all([
    db().from("cost_centers").select("id, name").eq("company_id", empresa.id).order("name"),
    db().from("vehicles").select("cost_center_id").eq("company_id", empresa.id).is("archived_at", null),
    db().from("bookings").select("price, cost_center_id, vehicles(cost_center_id)").eq("company_id", empresa.id).eq("status", "aprobada"),
  ]);
  type C = { price: number; cost_center_id: string | null; vehicles: { cost_center_id: string | null } | null };
  const gasto = (id: string) => ((citas ?? []) as unknown as C[]).filter((c) => (c.cost_center_id ?? c.vehicles?.cost_center_id) === id).reduce((s, c) => s + Number(c.price), 0);

  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/centros" titulo="Centros de costo" sub="Agrupa vehículos por área, sucursal o cliente para repartir el gasto">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <Tabla columnas={["Nombre", "Vehículos", "Gasto histórico", ""]} vacio={!centros?.length}>
          {(centros ?? []).map((c) => (
            <tr key={c.id}>
              <td className={td}>
                <form action={guardarCentro} className="flex gap-2"><input type="hidden" name="id" value={c.id} />
                  <input name="nombre" defaultValue={c.name} className={`${campo} max-w-60`} /><button className={btn2}>Renombrar</button></form>
              </td>
              <td className={td}>{(vehiculos ?? []).filter((v) => v.cost_center_id === c.id).length}</td>
              <td className={td}>{pesos(gasto(c.id))}</td>
              <td className={td}><form action={borrarCentro}><input type="hidden" name="id" value={c.id} /><button className={btnPeligro}>Borrar</button></form></td>
            </tr>
          ))}
        </Tabla>
        <Panel titulo="Nuevo centro de costo">
          <form action={guardarCentro} className="space-y-3">
            <input name="nombre" required minLength={2} placeholder="Ej. CEDIS Vallejo" className={campo} />
            <BotonEnvio enviando="Creando…">Crear</BotonEnvio>
          </form>
        </Panel>
      </div>
    </ShellFlota>
  );
}
