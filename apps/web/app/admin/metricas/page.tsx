import { pesos } from "@/components/app";
import { Barras, Kpi, Panel, SelectorPeriodo, periodo } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Métricas del negocio: volumen, ingresos de Tallerix, conversión y calidad. */
export default async function Metricas({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requiereStaff("metricas");
  const per = periodo((await searchParams).p);
  const desde = `${per.desde}T00:00:00-06:00`, hasta = `${per.hasta}T23:59:59-06:00`;
  const [{ data: citas }, { data: perfiles }, { data: talleres }, { data: splits }, { data: empresas }] = await Promise.all([
    db().from("bookings").select("status, price, company_id, scheduled_at, cancelled_by, workshop_id, workshops(name)").gte("scheduled_at", desde).lte("scheduled_at", hasta).limit(20000),
    db().from("profiles").select("role, created_at"),
    db().from("workshops").select("status"),
    db().from("payment_splits").select("amount, rate, recipient, payments!inner(released_at)").eq("recipient", "tallerix").gte("payments.released_at", desde).lte("payments.released_at", hasta),
    db().from("companies").select("id"),
  ]);
  const c = (citas ?? []) as unknown as { status: string; price: number; company_id: string | null; scheduled_at: string; cancelled_by: string | null; workshop_id: string; workshops: { name: string } | null }[];
  const aprobadas = c.filter((x) => x.status === "aprobada");
  const gmv = aprobadas.reduce((s, x) => s + Number(x.price), 0);
  const ingreso = ((splits ?? []) as { amount: number }[]).reduce((s, x) => s + Number(x.amount), 0);
  const nuevos = (perfiles ?? []).filter((p) => p.created_at >= desde && p.created_at <= hasta).length;
  const porMes = new Map<string, number>();
  for (const x of aprobadas) { const k = x.scheduled_at.slice(0, 7); porMes.set(k, (porMes.get(k) ?? 0) + Number(x.price)); }
  const porTaller = new Map<string, number>();
  for (const x of aprobadas) { const k = x.workshops?.name ?? "—"; porTaller.set(k, (porTaller.get(k) ?? 0) + Number(x.price)); }
  const estado = (s: string) => c.filter((x) => x.status === s).length;
  return (
    <ShellAdmin activo="/admin/metricas" titulo="Métricas" sub={`${per.nombre} · ${per.desde} a ${per.hasta}`} acciones={<SelectorPeriodo actual={per.clave} base="/admin/metricas" />}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Valor de servicios aprobados" valor={pesos(gmv)} nota={`${aprobadas.length} servicios`} />
        <Kpi label="Ingreso de Tallerix" valor={pesos(ingreso)} nota={gmv ? `${((ingreso / gmv) * 100).toFixed(1)}% del valor` : ""} tono="ok" />
        <Kpi label="Citas del periodo" valor={c.length} nota={`${aprobadas.length ? Math.round((aprobadas.length / Math.max(1, c.length)) * 100) : 0}% terminan aprobadas`} />
        <Kpi label="Ticket promedio" valor={pesos(aprobadas.length ? gmv / aprobadas.length : 0)} />
        <Kpi label="Usuarios nuevos" valor={nuevos} nota={`${(perfiles ?? []).length} en total`} />
        <Kpi label="Talleres activos" valor={(talleres ?? []).filter((t) => t.status === "activo").length} nota={`${(talleres ?? []).filter((t) => t.status === "pendiente").length} en revisión`} />
        <Kpi label="Empresas" valor={(empresas ?? []).length} nota={`${c.filter((x) => x.company_id).length} citas de flotas`} />
        <Kpi label="Cancelaciones" valor={estado("cancelada")} nota={`${c.filter((x) => x.cancelled_by === "taller").length} por talleres · ${estado("en_disputa")} en disputa`} tono={estado("cancelada") ? "warn" : undefined} />
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel titulo="Valor aprobado por mes"><Barras datos={[...porMes.entries()].sort().map(([k, v]) => ({ nombre: `${MESES[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`, valor: v }))} formato={pesos} /></Panel>
        <Panel titulo="Talleres con más ventas"><Barras datos={[...porTaller.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([nombre, valor]) => ({ nombre, valor }))} formato={pesos} /></Panel>
        <Panel titulo="Citas por estado"><Barras datos={["pendiente_pago", "confirmada", "en_proceso", "terminada", "aprobada", "en_disputa", "cancelada"].map((s) => ({ nombre: s, valor: estado(s) }))} formato={(n) => String(n)} /></Panel>
        <Panel titulo="Usuarios por tipo"><Barras datos={[["cliente", "Particulares"], ["empresa_admin", "Gestores"], ["conductor", "Conductores"], ["taller", "Talleres"]].map(([k, t]) => ({ nombre: t, valor: (perfiles ?? []).filter((p) => p.role === k).length }))} formato={(n) => String(n)} /></Panel>
      </div>
    </ShellAdmin>
  );
}
