import Link from "next/link";
import { Aviso, pesos } from "@/components/app";
import { BotonEnvio } from "@/components/boton-envio";
import { Panel, btn2, campo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminEmpresa } from "@/lib/sesion";
import { guardarEmpresa, guardarReglas } from "../actions";
import { ShellFlota } from "../shell";

const REGIMENES = ["601 · General de Ley Personas Morales", "603 · Personas Morales con Fines no Lucrativos", "612 · Personas Físicas con Actividades Empresariales", "626 · Régimen Simplificado de Confianza"];
const USOS = ["G03 · Gastos en general", "I04 · Equipo de transporte", "S01 · Sin efectos fiscales"];
const L = ({ t, children }: { t: string; children: React.ReactNode }) => <label className="block"><span className="mb-1 block text-[13px] font-bold text-ink-2">{t}</span>{children}</label>;

export default async function Configuracion({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const { u, empresa } = await requiereAdminEmpresa();
  const q = await searchParams;
  const [{ data: c }, { count: llaves }] = await Promise.all([
    db().from("companies").select("legal_name, rfc, billing_mode, credit_limit, tax_regime, tax_zip, cfdi_use, requires_approval, card_allowed, business_rules, csf_path").eq("id", empresa.id).single(),
    db().from("api_clients").select("id", { count: "exact", head: true }).eq("company_id", empresa.id),
  ]);
  const r = (c?.business_rules ?? {}) as { aprobar_desde?: number | null; limite_por_cita?: number | null; limite_mensual_conductor?: number | null; notas?: string | null };
  return (
    <ShellFlota empresa={empresa.nombre} esAdmin={u.esAdmin} activo="/flota/configuracion" titulo="Configuración">
      <Aviso error={q.e} ok={q.ok} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel titulo="Datos fiscales">
          <form action={guardarEmpresa} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><L t="Razón social"><input name="razon" required defaultValue={c?.legal_name ?? ""} className={campo} /></L></div>
            <L t="RFC"><input name="rfc" maxLength={13} defaultValue={c?.rfc ?? ""} className={`${campo} uppercase`} /></L>
            <L t="Código postal fiscal"><input name="cp" maxLength={5} inputMode="numeric" defaultValue={c?.tax_zip ?? ""} className={campo} /></L>
            <L t="Régimen fiscal"><select name="regimen" defaultValue={c?.tax_regime ?? ""} className={campo}><option value="">Elegir…</option>{REGIMENES.map((x) => <option key={x}>{x}</option>)}</select></L>
            <L t="Uso de CFDI"><select name="uso_cfdi" defaultValue={c?.cfdi_use ?? ""} className={campo}><option value="">Elegir…</option>{USOS.map((x) => <option key={x}>{x}</option>)}</select></L>
            <p className="text-[12.5px] text-muted sm:col-span-2">{c?.csf_path ? "Constancia de situación fiscal cargada." : "Falta tu constancia de situación fiscal."} Los talleres usan estos datos para facturarte cada servicio.</p>
            <div className="sm:col-span-2"><BotonEnvio enviando="Guardando…">Guardar</BotonEnvio></div>
          </form>
        </Panel>
        <Panel titulo="Reglas de la empresa">
          <form action={guardarReglas} className="space-y-3">
            <label className="flex items-start gap-3 text-[14px]"><input type="checkbox" name="aprobacion" defaultChecked={c?.requires_approval ?? true} className="mt-0.5 h-5 w-5 accent-[#0E1726]" /><span><b>Las citas de los conductores necesitan aprobación</b><span className="block text-[12.5px] text-muted">Recomendado. Si lo apagas, se confirman solas con el saldo.</span></span></label>
            <L t="Pedir aprobación solo desde (MXN)"><input name="aprobar_desde" inputMode="decimal" defaultValue={r.aprobar_desde ?? ""} placeholder="Todas las citas" className={campo} /></L>
            <L t="Monto máximo por cita sin escalar (MXN)"><input name="limite_cita" inputMode="decimal" defaultValue={r.limite_por_cita ?? ""} placeholder="Sin límite" className={campo} /></L>
            <L t="Gasto máximo mensual por conductor (MXN)"><input name="limite_conductor" inputMode="decimal" defaultValue={r.limite_mensual_conductor ?? ""} placeholder="Sin límite" className={campo} /></L>
            <L t="Otras reglas o notas internas"><textarea name="notas" rows={2} defaultValue={r.notas ?? ""} className={`${campo} h-auto py-2`} /></L>
            <BotonEnvio enviando="Guardando…">Guardar reglas</BotonEnvio>
          </form>
        </Panel>
        <Panel titulo="Cobro y facturación">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[15px]">
            <dt className="text-muted">Modalidad</dt><dd className="font-bold">Prepago (cuenta corriente) <span className="block text-[12.5px] font-normal text-muted">La línea de crédito con estado de cuenta mensual llega después del lanzamiento.</span></dd>
            <dt className="text-muted">Tarjeta corporativa</dt><dd>{c?.card_allowed ? "Autorizada" : "No autorizada"}</dd>
          </dl>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[13px] text-ink-2">
            <li>Cada <b>taller</b> te factura el servicio que hizo (CFDI a nombre de tu empresa con los datos de arriba).</li>
            <li><b>Tallerix</b> solo factura penalizaciones por cancelación tardía, si las hay.</li>
            <li>Tus órdenes de trabajo y el Excel mensual sirven para conciliar todas las facturas.</li>
          </ul>
        </Panel>
        <Panel titulo="Integración por API">
          <p className="text-[15px]">{llaves ?? 0} {llaves === 1 ? "llave de API activa" : "llaves de API activas"}.</p>
          <p className="mt-1 text-[13px] text-muted">Conecta tu ERP o sistema de flota para crear citas, recibir avisos (webhooks) y bajar órdenes de trabajo.</p>
          <p className="mt-2 text-[13px] font-semibold">Lo que suelen pedir los clientes:</p>
          <ul className="list-disc pl-5 text-[13px] text-ink-2"><li>Crear y cancelar citas desde su sistema</li><li>Webhooks de cita confirmada, terminada y aprobada</li><li>Sincronizar unidades y centros de costo</li><li>Descarga de órdenes y gastos para su ERP (SAP, Oracle, Odoo)</li><li>Inicio de sesión único (SSO) para sus empleados</li></ul>
          <Link href="/docs" className={`${btn2} mt-3`}>Ver manual de integración</Link>
        </Panel>
      </div>
    </ShellFlota>
  );
}
