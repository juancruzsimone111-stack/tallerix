import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase-server";
import { db } from "@/lib/db";

/** Destino del enlace del correo: cambia el código por una sesión y entra a la app. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const { data, error } = await (await authClient()).auth.exchangeCodeForSession(code);
    if (!error) {
      await db().rpc("aceptar_invitaciones", { p_profile: data.user.id });
      return NextResponse.redirect(new URL("/inicio", request.url));
    }
    console.error("confirmar", error.code);
  }
  return NextResponse.redirect(new URL("/entrar?e=enlace_invalido", request.url));
}
