import { redirect } from "next/navigation";
import { Aviso, Pantalla, navDe } from "@/components/app";
import { ListaPendientes } from "@/components/lista-pendientes";
import { db } from "@/lib/db";
import { pendientesEmpresa } from "@/lib/pendientes";
import { requiereEmpresa } from "@/lib/sesion";
import { resolverCita } from "../../flota/actions";

export default async function PendientesMovil({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { empresa } = await requiereEmpresa();
  if (empresa.rol !== "admin") redirect("/empresa");
  const { e, ok } = await searchParams;
  const [lista, { data: w }] = await Promise.all([pendientesEmpresa(empresa.id), db().from("wallets").select("balance, frozen").eq("company_id", empresa.id).maybeSingle()]);
  const disponible = Number(w?.balance ?? 0) - Number(w?.frozen ?? 0);
  return (
    <Pantalla titulo="Pendientes" sub="Lo que espera tu decisión. Masivos, Excel y reportes: en la computadora." nav={navDe(empresa.rol)} activo="/empresa/pendientes">
      <Aviso error={e} ok={ok} />
      <ListaPendientes lista={lista} resolver={resolverCita} volver="/empresa/pendientes" disponible={disponible} cuenta="/flota/cuenta" base="/empresa/citas/" />
    </Pantalla>
  );
}
