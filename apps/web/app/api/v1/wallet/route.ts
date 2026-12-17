import { auth, fail, isResponse, ok } from "@/lib/api";
import { db } from "@/lib/db";

/** Saldo de la cuenta corriente: total, congelado en citas en curso y disponible. */
export async function GET(req: Request) {
  const c = await auth(req, "bookings:read");
  if (isResponse(c)) return c;
  const { data } = await db().from("wallets").select("balance, frozen, currency").eq("company_id", c.company_id).maybeSingle();
  if (!data) return fail(404, "wallet_not_found", "Tu empresa no tiene cuenta corriente activa.");
  return ok({ balance: Number(data.balance), frozen: Number(data.frozen), available: Number(data.balance) - Number(data.frozen), currency: data.currency });
}
