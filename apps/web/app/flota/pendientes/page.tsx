import { Aviso } from "@/components/app";
import { ListaPendientes } from "@/components/lista-pendientes";
import { db } from "@/lib/db";
import { pendientesEmpresa } from "@/lib/pendientes";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { resolverCita } from "../actions";
import { ShellFlota } from "../shell";

export default async function PendientesFlota({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const { e, ok } = await searchParams;
  const [lista, { data: w }] = await Promise.all([pendientesEmpresa(empresa.id), db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle()]);
  const disponible = Number(w?.balance ?? 0) - Number(w?.frozen ?? 0);
  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/pendientes" titulo="Pendientes" sub={`${lista.length} por resolver · saldo disponible ${new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(disponible)}`}>
      <Aviso error={e} ok={ok} />
      <ListaPendientes lista={lista} resolver={resolverCita} volver="/flota/pendientes" disponible={disponible} cuenta="/flota/cuenta" />
    </ShellFlota>
  );
}
