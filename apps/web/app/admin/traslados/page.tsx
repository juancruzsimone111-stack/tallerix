import Link from "next/link";
import { fechaHora } from "@/components/app";
import { Panel, Tabla, btn, btn2, td } from "@/components/backoffice";
import { db } from "@/lib/db";
import { requiereStaff } from "@/lib/staff";
import { ESTADO_TRASLADO, MODO_CORTO, enlaceTraslado, type Modo } from "@/lib/traslados";
import { ShellAdmin } from "../shell";

type T = { id: string; leg: string; mode: Modo; status: string; driver_name: string | null; driver_phone: string | null; pickup_address: string | null; dropoff_address: string | null; token: string | null; created_at: string; picked_up_at: string | null; delivered_at: string | null;
  bookings: { id: string; work_order: string | null; scheduled_at: string; companies: { legal_name: string } | null; workshops: { name: string } | null } | null };

export default async function Traslados({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  await requiereStaff("traslados");
  const q = await searchParams;
  const activos = q.ver !== "todos";
  let c = db().from("vehicle_transfers").select("id, leg, mode, status, driver_name, driver_phone, pickup_address, dropoff_address, token, created_at, picked_up_at, delivered_at, bookings(id, work_order, scheduled_at, companies(legal_name), workshops(name))").order("created_at", { ascending: false }).limit(200);
  if (activos) c = c.in("status", ["programado", "en_camino", "recogido"]);
  const { data } = await c;
  const lista = (data ?? []) as unknown as T[];
  return (
    <ShellAdmin activo="/admin/traslados" titulo="Traslados" sub={activos ? `${lista.length} traslados en curso o programados` : "Todos los traslados"}
      acciones={<><Link href="/admin/traslados" className={activos ? btn : btn2}>En curso</Link><Link href="/admin/traslados?ver=todos" className={activos ? btn2 : btn}>Todos</Link></>}>
      <Panel>
        <Tabla fija vacio={!lista.length} mensajeVacio="Sin traslados." columnas={["Orden", "Cliente", "Taller", "Tramo", "Quién", "Estado", "Cita", ""]}>
          {lista.map((t) => (
            <tr key={t.id}>
              <td className={`${td} cifra`}>{t.bookings?.work_order ?? "—"}</td>
              <td className={td}>{t.bookings?.companies?.legal_name ?? "Particular"}</td>
              <td className={td}>{t.bookings?.workshops?.name ?? "—"}</td>
              <td className={td}>{t.leg === "ida" ? "Ida" : "Regreso"}</td>
              <td className={td}>{MODO_CORTO[t.mode]}{t.driver_name ? ` · ${t.driver_name}` : ""}{t.driver_phone && <><br /><a className="text-link" href={`tel:${t.driver_phone}`}>{t.driver_phone}</a></>}</td>
              <td className={td}>{ESTADO_TRASLADO[t.status]}</td>
              <td className={td}>{t.bookings ? fechaHora(t.bookings.scheduled_at) : "—"}</td>
              <td className={`${td} whitespace-nowrap`}>{t.bookings && <Link href={`/admin/citas/${t.bookings.id}`} className="font-semibold text-link">Cita →</Link>}{t.token && <> · <a href={enlaceTraslado(t.token)} target="_blank" rel="noreferrer" className="text-link">Enlace</a></>}</td>
            </tr>
          ))}
        </Tabla>
      </Panel>
    </ShellAdmin>
  );
}
