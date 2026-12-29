import { db } from "./db";

// Bancos por los 3 primeros dígitos de la CLABE (catálogo SPEI de Banxico, los más usados).
const BANCOS: Record<string, string> = {
  "002": "Banamex", "006": "Bancomext", "009": "Banobras", "012": "BBVA México", "014": "Santander", "019": "Banjército", "021": "HSBC",
  "030": "BanBajío", "036": "Inbursa", "042": "Mifel", "044": "Scotiabank", "058": "Banregio", "059": "Invex", "060": "Bansi", "062": "Afirme",
  "072": "Banorte", "106": "Bank of America", "113": "Ve por Más", "127": "Banco Azteca", "130": "Compartamos", "132": "Multiva", "136": "Intercam",
  "137": "BanCoppel", "138": "ABC Capital", "140": "Consubanco", "143": "CIBanco", "145": "Bbase", "147": "Bankaool", "148": "PagaTodo",
  "150": "Inmobiliario Mexicano", "152": "Bancrea", "156": "Sabadell", "166": "Banco del Bienestar", "167": "Hey Banco", "638": "Nu México",
  "646": "STP", "659": "Opciones Empresariales", "699": "Fondeadora", "703": "Tesored", "706": "Arcus", "710": "Nvio", "722": "Mercado Pago W",
  "728": "Spin by OXXO", "684": "Transfer",
};

/** Revisa los 18 dígitos y el dígito verificador (pesos 3, 7, 1 de Banxico). Devuelve el banco si es válida. */
export function validarClabe(valor: string): { ok: true; clabe: string; banco: string } | { ok: false; error: string } {
  const c = valor.replace(/\D/g, "");
  if (c.length !== 18) return { ok: false, error: "La CLABE tiene 18 dígitos." };
  const pesos = [3, 7, 1];
  const suma = c.slice(0, 17).split("").reduce((s, d, i) => s + ((Number(d) * pesos[i % 3]) % 10), 0);
  const dv = (10 - (suma % 10)) % 10;
  if (dv !== Number(c[17])) return { ok: false, error: "Esa CLABE no es válida: revisa los números." };
  return { ok: true, clabe: c, banco: BANCOS[c.slice(0, 3)] ?? `Banco ${c.slice(0, 3)}` };
}

export const ocultarClabe = (c: string) => `•••• •••• ${c.slice(-4)}`;

export type Cuenta = { id: string; holder_name: string; rfc: string; clabe: string; bank_name: string | null; status: string; review_note: string | null; created_at: string; verified_at: string | null };
export type Pago = { id: string; booking_id: string; gross: number; subtotal: number; iva: number; commission: number; isr_withheld: number; iva_withheld: number; deductions: number; net: number;
  person_type: string | null; scheduled_for: string; status: string; tracking_key: string | null; paid_at: string | null; created_at: string; orden: string | null; servicio: string };

export const ESTADO_PAGO: Record<string, { txt: string; tono: "ok" | "warn" | "err" | "gray" }> = {
  programado: { txt: "Programado", tono: "gray" }, sin_cuenta: { txt: "Falta tu cuenta", tono: "warn" }, sin_factura: { txt: "Falta la factura", tono: "warn" }, en_proceso: { txt: "Enviando", tono: "gray" },
  pagado: { txt: "Transferido", tono: "ok" }, fallido: { txt: "Rebotó", tono: "err" },
};

export async function cuentasDelTaller(tallerId: string) {
  const { data } = await db().from("workshop_bank_accounts").select("id, holder_name, rfc, clabe, bank_name, status, review_note, created_at, verified_at")
    .eq("workshop_id", tallerId).in("status", ["verificada", "pendiente", "rechazada"]).order("created_at", { ascending: false }).limit(3);
  const lista = (data ?? []) as Cuenta[];
  return { activa: lista.find((c) => c.status === "verificada") ?? null, revision: lista.find((c) => c.status === "pendiente") ?? null, rechazada: lista[0]?.status === "rechazada" ? lista[0] : null };
}

export async function pagosDelTaller(tallerId: string, limite = 100): Promise<Pago[]> {
  const { data } = await db().from("workshop_payouts")
    .select("id, booking_id, gross, subtotal, iva, commission, isr_withheld, iva_withheld, deductions, net, person_type, scheduled_for, status, tracking_key, paid_at, created_at, bookings(work_order, workshop_services(service_catalog(name)))")
    .eq("workshop_id", tallerId).order("created_at", { ascending: false }).limit(limite);
  type Fila = Omit<Pago, "orden" | "servicio"> & { bookings: { work_order: string | null; workshop_services: { service_catalog: { name: string } | null } | null } | null };
  return ((data ?? []) as unknown as Fila[]).map(({ bookings: b, ...p }) => ({
    ...p, gross: Number(p.gross), subtotal: Number(p.subtotal), iva: Number(p.iva), commission: Number(p.commission), isr_withheld: Number(p.isr_withheld),
    iva_withheld: Number(p.iva_withheld), deductions: Number(p.deductions), net: Number(p.net), orden: b?.work_order ?? null, servicio: b?.workshop_services?.service_catalog?.name ?? "Servicio",
  }));
}

export async function tasasRetencion() {
  const { data } = await db().from("retention_rates").select("person_type, isr_rate, iva_rate, confirmed");
  return Object.fromEntries((data ?? []).map((r) => [r.person_type, { isr: Number(r.isr_rate), iva: Number(r.iva_rate), confirmada: r.confirmed }])) as Record<string, { isr: number; iva: number; confirmada: boolean }>;
}

/** Layout CSV para dispersión SPEI por lotes (se carga en la banca empresarial). */
export function csvDispersion(filas: { clabe: string; titular: string; rfc: string; monto: number; concepto: string; referencia: string }[]) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  return ["CLABE,Beneficiario,RFC,Monto,Concepto,Referencia", ...filas.map((f) => [f.clabe, esc(f.titular), f.rfc, f.monto.toFixed(2), esc(f.concepto.slice(0, 40)), f.referencia].join(","))].join("\n");
}
