import { db } from "./db";

/**
 * Lo que el taller ya cobró, con la misma regla en celular, back office y tablero:
 * cuenta todo pago donde al taller le tocó dinero (servicios aprobados, disputas con reembolso parcial
 * y la compensación del 5% cuando el cliente cancela con menos de 24 h).
 */
export type Cobro = {
  id: string;
  fecha: string | null;
  servicio: string;
  tipo: "servicio" | "disputa_parcial" | "compensacion";
  precio: number;
  comision: number;
  descuento: number;
  neto: number;
};

type Fila = {
  id: string; released_at: string | null; amount: number; status: string;
  bookings: { status: string; scheduled_at: string; cancelled_at: string | null; workshop_services: { service_catalog: { name: string } | null } | null } | null;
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
      .select("id, released_at, amount, status, bookings!inner(workshop_id, status, scheduled_at, cancelled_at, workshop_services(service_catalog(name))), payment_splits(recipient, amount, rate)")
      .eq("bookings.workshop_id", tallerId).in("status", ["liberado", "reembolso_parcial"]).limit(limite),
    db().from("payments").select("amount, bookings!inner(workshop_id)").eq("bookings.workshop_id", tallerId).eq("status", "retenido"),
    db().from("workshop_deductions").select("id, reason, amount, remaining, created_at").eq("workshop_id", tallerId).order("created_at", { ascending: false }),
  ]);
  const suma = (f: Fila, cond: (s: Fila["payment_splits"][number]) => boolean) => f.payment_splits.filter(cond).reduce((t, s) => t + Number(s.amount), 0);
  const cobros: Cobro[] = ((data ?? []) as unknown as Fila[])
    .map((f) => {
      const cancelada = f.bookings?.status === "cancelada";
      const tipo: Cobro["tipo"] = cancelada ? "compensacion" : f.status === "reembolso_parcial" ? "disputa_parcial" : "servicio";
      return {
        id: f.id,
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
    deudas: deudas ?? [],
  };
}
