import Link from "next/link";
import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { guardarEmpresa } from "../actions";
import { ShellFlota } from "../shell";

const MODO: Record<string, string> = { prepago: "Prepago (cuenta corriente)", limite: "Línea de crédito", mixto: "Mixto" };

export default async function Configuracion({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: c }, { count: llaves }] = await Promise.all([
    db().from("companies").select("legal_name, rfc, billing_mode, credit_limit").eq("id", empresa.id).single(),
    db().from("api_clients").select("id", { count: "exact", head: true }).eq("company_id", empresa.id),
  ]);
  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/configuracion" titulo="Configuración">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Datos fiscales">
          <form action={guardarEmpresa} className="space-y-3">
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">Razón social</span><input name="razon" required defaultValue={c?.legal_name ?? ""} className={campo} /></label>
            <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">RFC</span><input name="rfc" maxLength={13} defaultValue={c?.rfc ?? ""} className={`${campo} uppercase`} /></label>
            <BotonEnvio enviando="Guardando…">Guardar</BotonEnvio>
          </form>
        </Panel>
        <Panel titulo="Cobro">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
            <dt className="text-muted">Modalidad</dt><dd className="font-bold">{MODO[c?.billing_mode ?? "prepago"]}</dd>
            {c?.billing_mode !== "prepago" && <><dt className="text-muted">Línea de crédito</dt><dd className="font-bold">{pesos(c?.credit_limit ?? 0)}</dd></>}
          </dl>
          <p className="mt-3 text-[13px] text-muted">Para cambiar la modalidad o pedir línea de crédito, escríbele al equipo de Tallerix.</p>
        </Panel>
        <Panel titulo="Integración por API">
          <p className="text-[15px]">{llaves ?? 0} llave{llaves === 1 ? "" : "s"} de API activas.</p>
          <p className="mt-1 text-[13px] text-muted">Conecta tu sistema de flota para agendar y recibir avisos automáticos.</p>
          <Link href="/docs" className={`${btn2} mt-3`}>Ver manual de integración</Link>
        </Panel>
      </div>
    </ShellFlota>
  );
}
