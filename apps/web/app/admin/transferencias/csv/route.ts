import { db } from "@/lib/db";
import { csvDispersion } from "@/lib/pagos-taller";
import { requiereStaff } from "@/lib/staff";

/** Lote SPEI de los pagos programados hasta hoy, para cargarlo en la banca empresarial. */
export async function GET() {
  await requiereStaff("pagos");
  const hoy = new Date().toISOString().slice(0, 10);
  const { data } = await db().from("workshop_payouts")
    .select("id, net, bookings(work_order), workshop_bank_accounts!inner(clabe, holder_name, rfc)")
    .eq("status", "programado").lte("scheduled_for", hoy).order("scheduled_for");
  type F = { id: string; net: number; bookings: { work_order: string | null } | null; workshop_bank_accounts: { clabe: string; holder_name: string; rfc: string } };
  const filas = ((data ?? []) as unknown as F[]).map((p) => ({
    clabe: p.workshop_bank_accounts.clabe, titular: p.workshop_bank_accounts.holder_name, rfc: p.workshop_bank_accounts.rfc,
    monto: Number(p.net), concepto: `Tallerix ${p.bookings?.work_order ?? ""}`.trim(), referencia: p.id.replace(/-/g, "").slice(0, 7).replace(/\D/g, "0"),
  }));
  return new Response("\uFEFF" + csvDispersion(filas), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="tallerix-spei-${hoy}.csv"` },
  });
}
