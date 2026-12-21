import { db } from "./db";

/**
 * Lo que el taller ya cobró, con la misma regla en celular, back office y tablero:
 * cuenta todo pago donde al taller le tocó dinero (servicios aprobados, disputas con reembolso parcial
 * y la compensación del 5% cuando el cliente cancela con menos de 24 h).
 */
export type Cobro = {
  id: string;
  cita: string | null;
  orden: string | null;
  fecha: string | null;
  servicio: string;
  tipo: "servicio" | "disputa_parcial" | "compensacion";
  precio: number;
  comision: number;
  descuento: number;
  neto: number;
};

type Fila = {
  id: string; released_at: string | null; amount: number; status: string; booking_id: string;
  bookings: { status: string; work_order: string | null; scheduled_at: string; cancelled_at: string | null; workshop_services: { service_catalog: { name: string } | null } | null } | null;
  payment_splits: { recipient: string; amount: number; rate: number }[];
};

export const TIPO_COBRO: Record<Cobro["tipo"], string> = {
  servicio: "",
  disputa_parcial: "Disputa con reembolso parcial",
  compensacion: "Compensación: el cliente canceló con menos de 24 h",
};

export async function cobrosDelTaller(tallerId: string, limite = 200) {
  const [{ data }, { data: retenidos }, { data: deudas }] = await Promise.all([
    db().from("payments")
      .select("id, booking_id, released_at, amount, status, bookings!inner(workshop_id, work_order, status, scheduled_at, cancelled_at, workshop_services(service_catalog(name))), payment_splits(recipient, amount, rate)")
      .eq("bookings.workshop_id", tallerId).in("status", ["liberado", "reembolso_parcial"]).limit(limite),
    db().from("payments").select("amount, booking_id, bookings!inner(workshop_id, work_order, status, approval_deadline, workshop_services(service_catalog(name)))").eq("bookings.workshop_id", tallerId).eq("status", "retenido"),
    db().from("workshop_deductions").select("id, reason, amount, remaining, created_at").eq("workshop_id", tallerId).order("created_at", { ascending: false }),
  ]);
  const suma = (f: Fila, cond: (s: Fila["payment_splits"][number]) => boolean) => f.payment_splits.filter(cond).reduce((t, s) => t + Number(s.amount), 0);
  const cobros: Cobro[] = ((data ?? []) as unknown as Fila[])
    .map((f) => {
      const cancelada = f.bookings?.status === "cancelada";
      const tipo: Cobro["tipo"] = cancelada ? "compensacion" : f.status === "reembolso_parcial" ? "disputa_parcial" : "servicio";
      return {
        id: f.id, cita: f.booking_id ?? null, orden: f.bookings?.work_order ?? null,
        fecha: f.released_at ?? f.bookings?.cancelled_at ?? f.bookings?.scheduled_at ?? null,
        servicio: f.bookings?.workshop_services?.service_catalog?.name ?? "Servicio",
        tipo,
        precio: Number(f.amount),
        // En una compensación la parte de Tallerix la paga el cliente: no es comisión del taller
        comision: tipo === "compensacion" ? 0 : suma(f, (s) => s.recipient === "tallerix" && Number(s.rate) > 0),
        descuento: suma(f, (s) => s.recipient === "tallerix" && Number(s.rate) === 0),
        neto: suma(f, (s) => s.recipient === "taller"),
      };
    })
    .filter((c) => c.neto > 0 || c.tipo === "servicio")
    .sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
  return {
    cobros,
    neto: cobros.reduce((t, c) => t + c.neto, 0),
    comision: cobros.reduce((t, c) => t + c.comision, 0),
    retenido: (retenidos ?? []).reduce((t, p) => t + Number(p.amount), 0),
    // Pagos retenidos que esperan algo (aprobación del cliente o una disputa) — van primero
    enEspera: ((retenidos ?? []) as unknown as { amount: number; booking_id: string; bookings: { work_order: string | null; status: string; approval_deadline: string | null; workshop_services: { service_catalog: { name: string } | null } | null } }[])
      .filter((p) => ["terminada", "en_disputa"].includes(p.bookings.status))
      .map((p) => ({ cita: p.booking_id, orden: p.bookings.work_order, servicio: p.bookings.workshop_services?.service_catalog?.name ?? "Servicio", monto: Number(p.amount), estado: p.bookings.status, limite: p.bookings.approval_deadline })),
    deudas: deudas ?? [],
  };
}
