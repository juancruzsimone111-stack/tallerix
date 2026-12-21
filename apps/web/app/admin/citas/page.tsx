import Link from "next/link";
import { Estado, fechaHora, pesos } from "@/components/app";
import { Tabla, btn, btn2, campo, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

export default async function CitasAdmin({ searchParams }: { searchParams: Promise<{ estado?: string; aprobacion?: string; b?: string; desde?: string; hasta?: string }> }) {
  await requiereStaff("citas");
  const f = await searchParams;
  let q = db().from("bookings").select("id, work_order, status, approval_status, scheduled_at, price, company_id, workshops(name), workshop_services(service_catalog(name)), companies(legal_name), cliente:profiles!bookings_customer_profile_id_fkey(full_name, email)").order("scheduled_at", { ascending: false }).limit(300);
  if (f.estado) q = q.eq("status", f.estado);
  if (f.aprobacion) q = q.eq("approval_status", f.aprobacion);
  if (f.b) q = q.ilike("work_order", `%${f.b.replace(/[%_]/g, "")}%`);
  if (f.desde) q = q.gte("scheduled_at", `${f.desde}T00:00:00-06:00`);
  if (f.hasta) q = q.lte("scheduled_at", `${f.hasta}T23:59:59-06:00`);
  const { data } = await q;
  type F = { id: string; work_order: string | null; status: string; approval_status: string | null; scheduled_at: string; price: number; workshops: { name: string } | null; workshop_services: { service_catalog: { name: string } | null } | null; companies: { legal_name: string } | null; cliente: { full_name: string | null; email: string | null } | null };
  return (
    <ShellAdmin activo="/admin/citas" titulo="Citas" sub={`${data?.length ?? 0} citas`}>
      <form className="mb-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <input name="b" defaultValue={f.b} placeholder="OT-…" className={campo} />
        <select name="estado" defaultValue={f.estado ?? ""} className={campo}><option value="">Todos los estados</option>{["pendiente_pago", "confirmada", "en_taller", "en_proceso", "terminada", "aprobada", "en_disputa", "cancelada", "no_show"].map((e) => <option key={e} value={e}>{e}</option>)}</select>
        <select name="aprobacion" defaultValue={f.aprobacion ?? ""} className={campo}><option value="">Toda aprobación</option><option value="pendiente">Pendiente de gestor</option><option value="aprobada">Aprobada</option><option value="rechazada">Rechazada</option></select>
        <input type="date" name="desde" defaultValue={f.desde} className={campo} /><input type="date" name="hasta" defaultValue={f.hasta} className={campo} />
        <div className="flex gap-2"><button className={btn}>Filtrar</button><Link href="/admin/citas" className={btn2}>Limpiar</Link></div>
      </form>
      <Tabla fija columnas={["Orden", "Cita", "Cliente", "Taller", "Servicio", "Monto", "Estado", ""]} vacio={!data?.length}>
        {((data ?? []) as unknown as F[]).map((c) => (
          <tr key={c.id}>
            <td className={`${td} cifra`}>{c.work_order}</td>
            <td className={`${td} whitespace-nowrap`}>{fechaHora(c.scheduled_at)}</td>
            <td className={td}>{c.companies?.legal_name ?? c.cliente?.full_name ?? c.cliente?.email}</td>
            <td className={td}>{c.workshops?.name}</td>
            <td className={td}>{c.workshop_services?.service_catalog?.name}</td>
            <td className={`${td} cifra`}>{pesos(Number(c.price))}</td>
            <td className={td}>{c.approval_status === "pendiente" ? <span className="text-[12px] font-semibold text-warn-ink">Espera gestor</span> : <Estado status={c.status} />}</td>
            <td className={td}><Link href={`/admin/citas/${c.id}`} className="text-[13px] font-bold text-link">Ver</Link></td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
