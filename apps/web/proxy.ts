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
        lista.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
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
  return response;
}

export const config = {
  matcher: ["/", "/inicio/:path*", "/mi/:path*", "/empresa/:path*", "/taller/:path*", "/perfil/:path*", "/flota/:path*", "/portal/:path*", "/admin/:path*", "/disenos", "/colores", "/tanda-2", "/registro/:path*", "/entrar"],
};
