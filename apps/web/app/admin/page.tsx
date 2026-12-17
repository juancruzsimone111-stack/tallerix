import Link from "next/link";
import { pesos } from "@/components/app";
import { Kpi, Panel } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereAdminTallerix } from "@/lib/sesion";
import { ShellAdmin } from "./shell";

export default async function Admin() {
  await requiereAdminTallerix();
  const [rec, disp, tall, gar, ret] = await Promise.all([
    db().from("wallet_topups").select("amount").eq("status", "pendiente"),
    db().from("bookings").select("id", { count: "exact", head: true }).eq("status", "en_disputa"),
    db().from("workshops").select("id", { count: "exact", head: true }).eq("status", "pendiente"),
    db().from("warranties").select("id", { count: "exact", head: true }).eq("status", "reclamada"),
    db().from("payments").select("amount").eq("status", "retenido"),
  ]);
  const montoRec = (rec.data ?? []).reduce((s, r) => s + Number(r.amount), 0);
  return (
    <ShellAdmin activo="/admin" titulo="Pendientes" sub="Lo que necesita a alguien del equipo">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Link href="/admin/recargas"><Kpi label="Recargas por acreditar" valor={rec.data?.length ?? 0} nota={pesos(montoRec)} tono={rec.data?.length ? "warn" : "ok"} /></Link>
        <Link href="/admin/disputas"><Kpi label="Disputas abiertas" valor={disp.count ?? 0} tono={disp.count ? "err" : "ok"} /></Link>
        <Link href="/admin/talleres"><Kpi label="Talleres por aprobar" valor={tall.count ?? 0} tono={tall.count ? "warn" : "ok"} /></Link>
        <Kpi label="Garantías reclamadas" valor={gar.count ?? 0} tono={gar.count ? "warn" : "ok"} />
        <Kpi label="Dinero en custodia" valor={pesos((ret.data ?? []).reduce((s, p) => s + Number(p.amount), 0))} />
      </div>
      <div className="mt-5"><Panel titulo="Cómo se usa"><p className="text-[14px] text-muted">Acredita una recarga solo cuando veas la transferencia en el banco con su referencia. Para disputas, revisa las fotos y el motivo antes de decidir: el dinero se mueve en el momento.</p></Panel></div>
    </ShellAdmin>
  );
}
