import Link from "next/link";
import { fechaHora, pesos } from "@/components/app";
import { Panel } from "@/components/backoffice";
import { db } from "@/lib/db";
import { puede, requiereStaff, type Area } from "@/lib/staff";
import { ShellAdmin } from "./shell";

export default async function Admin() {
  const u = await requiereStaff("inicio");
  const hace24 = new Date(Date.now() - 24 * 3600e3).toISOString();
  const [rec, disp, vencidas, tall, gar, ret, leads, sinAprobar, ia] = await Promise.all([
    db().from("wallet_topups").select("amount").eq("status", "pendiente"),
    db().from("disputes").select("id", { count: "exact", head: true }).eq("status", "abierta"),
    db().from("disputes").select("id", { count: "exact", head: true }).eq("status", "abierta").lt("decide_by", new Date().toISOString()),
    db().from("workshops").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    db().from("warranties").select("booking_id", { count: "exact", head: true }).not("claimed_at", "is", null).neq("status", "resuelta"),
    db().from("payments").select("amount").eq("status", "retenido"),
    db().from("contact_leads").select("id", { count: "exact", head: true }).is("resolved_at", null),
    db().from("bookings").select("id", { count: "exact", head: true }).eq("approval_status", "pendiente").eq("status", "pendiente_pago").lt("created_at", hace24),
    db().from("ai_decisions").select("id", { count: "exact", head: true }).eq("escalated", true).gte("created_at", hace24),
  ]);
  const montoRec = (rec.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
  const tarjetas: { area: Area; href: string; t: string; n: number; nota?: string; tono: "err" | "warn" | "ok" }[] = [
    { area: "disputas", href: "/admin/disputas", t: "Disputas abiertas", n: disp.count ?? 0, nota: vencidas.count ? `${vencidas.count} fuera de plazo` : "dentro de plazo", tono: vencidas.count ? "err" : disp.count ? "warn" : "ok" },
    { area: "garantias", href: "/admin/garantias", t: "Garantías reclamadas", n: gar.count ?? 0, tono: gar.count ? "warn" : "ok" },
    { area: "talleres", href: "/admin/talleres?estado=pendiente", t: "Talleres por aprobar", n: tall.count ?? 0, tono: tall.count ? "warn" : "ok" },
    { area: "recargas", href: "/admin/recargas?estado=pendiente", t: "Recargas por acreditar", n: rec.data?.length ?? 0, nota: pesos(montoRec), tono: rec.data?.length ? "warn" : "ok" },
    { area: "contactos", href: "/admin/contactos?estado=abiertos", t: "Contactos y reclamos sin atender", n: leads.count ?? 0, tono: leads.count ? "warn" : "ok" },
    { area: "citas", href: "/admin/citas?aprobacion=pendiente", t: "Citas esperando a un gestor +24 h", n: sinAprobar.count ?? 0, tono: sinAprobar.count ? "warn" : "ok" },
    { area: "ia", href: "/admin/ia", t: "Decisiones de IA escaladas (24 h)", n: ia.count ?? 0, tono: ia.count ? "warn" : "ok" },
    { area: "pagos", href: "/admin/pagos", t: "Dinero en custodia", n: 0, nota: pesos((ret.data ?? []).reduce((s, p) => s + Number(p.amount), 0)), tono: "ok" },
  ];
  const tonos = { err: "border-err-b bg-err-l text-err-ink", warn: "border-warn-b bg-warn-l text-warn-ink", ok: "border-line bg-card text-ink" };
  return (
    <ShellAdmin activo="/admin" titulo={`Hola${u.nombre ? `, ${u.nombre.split(" ")[0]}` : ""}`} sub={`Lo que necesita a alguien del equipo · ${fechaHora(new Date().toISOString())}`}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tarjetas.filter((x) => puede(u.staff, x.area)).map((x) => (
          <Link key={x.href} href={x.href} className={`block rounded-xl border p-4 hover:ring-1 hover:ring-ink ${tonos[x.tono]}`}>
            <p className="text-[12.5px] font-semibold uppercase tracking-wide opacity-80">{x.t}</p>
            <p className="cifra mt-1 text-[30px] font-medium">{x.area === "pagos" ? x.nota : x.n}</p>
            {x.area !== "pagos" && x.nota && <p className="text-[13px]">{x.nota}</p>}
            <p className="mt-1 text-[13px] font-semibold underline">Abrir lista →</p>
          </Link>
        ))}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <Panel titulo="Reglas rápidas">
          <ul className="list-disc space-y-1 pl-5 text-[14px] text-ink-2">
            <li>Acredita una recarga solo cuando veas la transferencia en el banco con su referencia.</li>
            <li>Disputas: el taller tiene 72 h para responder y Tallerix 72 h más para decidir. Revisa fotos y videos de ambos.</li>
            <li>Garantías: contacta al taller en menos de 72 h y deja nota de lo acordado.</li>
            <li>Aprueba talleres solo con constancia fiscal, ubicación confirmada y fotos que muestren las bahías que declararon.</li>
          </ul>
        </Panel>
        <Panel titulo="Accesos rápidos">
          <div className="flex flex-wrap gap-2">
            {[["/admin/metricas", "Métricas", "metricas"], ["/admin/usuarios", "Buscar usuario", "usuarios"], ["/admin/ayuda", "Editar instructivos", "ayuda"], ["/admin/equipo", "Invitar al equipo", "equipo"]].filter(([, , a]) => puede(u.staff, a as Area)).map(([h, t]) => <Link key={h} href={h} className="rounded-full border border-line bg-surf px-4 py-2 text-[14px] font-semibold hover:border-ink">{t}</Link>)}
          </div>
        </Panel>
      </div>
    </ShellAdmin>
  );
}
