import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import type { ZodType } from "zod";
import { db } from "./db";

export type ApiClient = { id: string; company_id: string; scopes: string[] };

/** Formato de error único para toda la API. */
export function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json({ error: { code, message, ...(details ? { details } : {}) } }, { status });
}

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * Autenticación por llave de API: `Authorization: Bearer tlx_live_…` o `tlx_test_…`.
 * Guardamos solo el prefijo (16 caracteres) y el hash SHA-256 de la llave completa.
 */
export async function auth(req: Request, scope?: string): Promise<ApiClient | NextResponse> {
  const header = req.headers.get("authorization") ?? "";
  const key = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!/^tlx_(live|test)_[A-Za-z0-9]{32,}$/.test(key)) {
    return fail(401, "unauthorized", "Falta la llave de API o tiene un formato inválido.");
  }
  const { data } = await db()
    .from("api_clients")
    .select("id, company_id, scopes, key_hash, revoked_at")
    .eq("key_prefix", key.slice(0, 16))
    .maybeSingle();
  if (!data || data.revoked_at || data.key_hash !== sha256(key)) {
    return fail(401, "unauthorized", "Llave de API inválida o revocada.");
  }
  if (scope && !data.scopes.includes(scope)) {
    return fail(403, "forbidden", `La llave no tiene el permiso ${scope}.`);
  }
  return { id: data.id, company_id: data.company_id, scopes: data.scopes };
}

export async function body<T>(req: Request, schema: ZodType<T>): Promise<T | NextResponse> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return fail(400, "invalid_json", "El cuerpo no es JSON válido.");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return fail(422, "validation_error", "Revisa los campos enviados.", parsed.error.issues);
  return parsed.data;
}

/** Traduce los errores de las funciones de base de datos a respuestas HTTP. */
const dbErrors: Record<string, [number, string]> = {
  vehicle_not_found: [404, "El vehículo no existe o no pertenece a tu empresa."],
  service_unavailable: [404, "El servicio del taller no está disponible."],
  booking_not_found: [404, "La cita no existe o no pertenece a tu empresa."],
  slot_too_soon: [409, "El horario debe ser al menos 30 minutos en el futuro."],
  outside_schedule: [409, "El taller no atiende en ese horario."],
  slot_taken: [409, "Ese horario ya está ocupado. Consulta /offers para ver horarios libres."],
  insufficient_funds: [402, "Saldo insuficiente en la cuenta corriente."],
  booking_not_cancellable: [409, "Solo se pueden cancelar citas confirmadas que aún no inician."],
  booking_not_completed: [409, "La cita todavía no está terminada."],
  dispute_window_closed: [409, "La ventana de 24 horas para disputar ya cerró o la cita no está terminada."],
  invalid_state: [409, "La cita no está en el estado correcto para esta acción."],
  evidence_required: [409, "Se necesitan al menos 2 fotos de evidencia validadas."],
  motivo_requerido: [422, "Falta el motivo de la cancelación: manda `reason` con al menos 3 caracteres."],
};

export function dbFail(message: string) {
  const known = dbErrors[message];
  if (known) return fail(known[0], message, known[1]);
  console.error("Error de base de datos", message);
  return fail(500, "internal_error", "Error interno. Intenta de nuevo.");
}

export function isResponse(x: unknown): x is NextResponse {
  return x instanceof NextResponse;
}
