import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { usuarioActual } from "@/lib/sesion";

const celda = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Evita fórmulas al abrir en Excel y escapa comillas
  const seguro = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${seguro.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const u = await usuarioActual();
  const empresa = u?.empresas.find((e) => e.rol === "admin");
  if (!u || !empresa) return NextResponse.json({ error: "sin_permiso" }, { status: 403 });
  const f = request.nextUrl.searchParams;
  let q = db().from("bookings")
    .select("scheduled_at, status, price, qr_code, external_ref, workshops(name), workshop_services(service_catalog(code, name)), vehicles(fleet_code, brand, model, plate), cost_centers(name)")
    .eq("company_id", empresa.id).order("scheduled_at", { ascending: false }).limit(5000);
  if (f.get("estado")) q = q.eq("status", f.get("estado")!);
  if (f.get("vehiculo")) q = q.eq("vehicle_id", f.get("vehiculo")!);
  if (f.get("desde")) q = q.gte("scheduled_at", `${f.get("desde")}T00:00:00-06:00`);
  if (f.get("hasta")) q = q.lte("scheduled_at", `${f.get("hasta")}T23:59:59-06:00`);
  const { data } = await q;
  type F = { scheduled_at: string; status: string; price: number; qr_code: string; external_ref: string | null; workshops: { name: string } | null;
    workshop_services: { service_catalog: { code: string; name: string } | null } | null; vehicles: { fleet_code: string | null; brand: string; model: string; plate: string | null } | null; cost_centers: { name: string } | null };
  const filas = ((data ?? []) as unknown as F[]).map((c) => [
    new Date(c.scheduled_at).toLocaleString("es-MX", { timeZone: "America/Mexico_City" }), c.status, c.price,
    c.workshop_services?.service_catalog?.code, c.workshop_services?.service_catalog?.name, c.workshops?.name,
    c.vehicles?.fleet_code, c.vehicles ? `${c.vehicles.brand} ${c.vehicles.model}` : "", c.vehicles?.plate, c.cost_centers?.name, c.qr_code, c.external_ref,
  ].map(celda).join(","));
  const encabezado = ["Fecha", "Estado", "Monto MXN", "Código servicio", "Servicio", "Taller", "Unidad", "Vehículo", "Placas", "Centro de costo", "Código de llegada", "Referencia externa"].map(celda).join(",");
  return new NextResponse("\uFEFF" + [encabezado, ...filas].join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tallerix-citas.csv"` },
  });
}
