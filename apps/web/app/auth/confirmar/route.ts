import { NextResponse, type NextRequest } from "next/server";
import { authClient } from "@/lib/supabase-server";

/** Destino del enlace del correo: cambia el código por una sesión y entra a la app. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const { error } = await (await authClient()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/inicio", request.url));
    console.error("confirmar", error.code);
  }
  return NextResponse.redirect(new URL("/entrar?e=enlace_invalido", request.url));
}
