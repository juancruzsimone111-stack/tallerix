import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PRIVADAS = ["/inicio", "/mi", "/empresa", "/taller", "/perfil", "/flota", "/portal", "/admin", "/disenos", "/colores", "/tanda-2", "/registro"];

/** Refresca la sesión en cada visita y manda a /entrar a quien no tenga sesión en rutas privadas. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (lista) => {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        // Sin "mantener sesión": las cookies de sesión duran hasta cerrar el navegador.
        const corta = request.cookies.get("tlx_corta")?.value === "1";
        lista.forEach(({ name, value, options }) => {
          const o = corta && value ? { ...options, maxAge: undefined, expires: undefined } : options;
          response.cookies.set(name, value, o);
        });
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  const ruta = request.nextUrl.pathname;
  if (!data.user && PRIVADAS.some((p) => ruta === p || ruta.startsWith(p + "/"))) {
    const destino = new URL("/entrar", request.url);
    destino.searchParams.set("destino", ruta + request.nextUrl.search);
    return NextResponse.redirect(destino);
  }
  // Recordar la última pantalla privada para volver ahí al entrar de nuevo.
  if (data.user && PRIVADAS.some((p) => ruta === p || ruta.startsWith(p + "/")) && request.method === "GET" && ruta !== "/inicio") {
    response.cookies.set("tlx_ultima", ruta + request.nextUrl.search, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 30, path: "/" });
  }
  return response;
}

export const config = {
  matcher: ["/", "/inicio/:path*", "/mi/:path*", "/empresa/:path*", "/taller/:path*", "/perfil/:path*", "/flota/:path*", "/portal/:path*", "/admin/:path*", "/disenos", "/colores", "/tanda-2", "/registro/:path*", "/entrar"],
};
