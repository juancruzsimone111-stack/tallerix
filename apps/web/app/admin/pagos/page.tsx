import Link from "next/link";
import { fechaHora, pesos } from "@/components/app";
import { Kpi, Tabla, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ShellAdmin } from "../shell";

/** Dinero en custodia: lo retenido por cita, lo liberado y las comisiones de Tallerix. */
export default async function Pagos() {
  await requiereStaff("pagos");
  const inicioMes = new Date(); inicioMes.setDate(1); inicioMes.setHours(0, 0, 0, 0);
  const [{ data: retenidos }, { data: splits }] = await Promise.all([
    db().from("payments").select("id, amount, method, held_at, booking_id, bookings(work_order, status, approval_deadline, workshops(name))").eq("status", "retenido").order("held_at"),
    db().from("payment_splits").select("recipient, amount, rate, payments!inner(released_at)").gte("payments.released_at", inicioMes.toISOString()),
  ]);
  type R = { id: string; amount: number; method: string; held_at: string | null; booking_id: string; bookings: { work_order: string; status: string; approval_deadline: string | null; workshops: { name: string } | null } | null };
  const lista = (retenidos ?? []) as unknown as R[];
  const s = (splits ?? []) as unknown as { recipient: string; amount: number; rate: number }[];
  const comision = s.filter((x) => x.recipient === "tallerix" && Number(x.rate) > 0).reduce((t, x) => t + Number(x.amount), 0);
  const aTalleres = s.filter((x) => x.recipient === "taller").reduce((t, x) => t + Number(x.amount), 0);
  return (
    <ShellAdmin activo="/admin/pagos" titulo="Dinero en custodia" sub="Lo retenido hasta que el cliente aprueba">
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Retenido ahora" valor={pesos(lista.reduce((t, p) => t + Number(p.amount), 0))} nota={`${lista.length} citas`} />
        <Kpi label="En disputa" valor={pesos(lista.filter((p) => p.bookings?.status === "en_disputa").reduce((t, p) => t + Number(p.amount), 0))} tono="warn" />
        <Kpi label="Liberado a talleres (mes)" valor={pesos(aTalleres)} />
        <Kpi label="Comisiones Tallerix (mes)" valor={pesos(comision)} tono="ok" />
      </div>
      <Tabla columnas={["Retenido desde", "Orden", "Taller", "Método", "Monto", "Estado", "Se libera"]} vacio={!lista.length}>
        {lista.map((p) => (
          <tr key={p.id}>
            <td className={`${td} whitespace-nowrap`}>{p.held_at ? fechaHora(p.held_at) : "—"}</td>
            <td className={`${td} cifra`}><Link href={`/admin/citas/${p.booking_id}`} className="font-bold text-link">{p.bookings?.work_order}</Link></td>
            <td className={td}>{p.bookings?.workshops?.name}</td>
            <td className={td}>{p.method === "cuenta_corriente" ? "Cuenta corriente" : "Tarjeta"}</td>
            <td className={`${td} cifra`}>{pesos(Number(p.amount))}</td>
            <td className={td}>{p.bookings?.status}</td>
            <td className={`${td} whitespace-nowrap`}>{p.bookings?.status === "terminada" && p.bookings.approval_deadline ? fechaHora(p.bookings.approval_deadline) : p.bookings?.status === "en_disputa" ? "Al resolver" : "Al aprobar"}</td>
          </tr>
        ))}
      </Tabla>
    </ShellAdmin>
  );
}
