import type { NextConfig } from "next";
const config: NextConfig = {
  // Fotos de evidencia: se comprimen en el celular (~400 KB c/u); 4 MB deja margen sin pasar el límite de Vercel (4.5 MB).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    // La web pública (/, /talleres, /flotas, /docs) se indexa; la app y los paneles no.
    const privadas = ["inicio", "mi", "entrar", "perfil", "empresa", "taller", "flota", "portal", "admin", "registro", "auth", "api", "disenos", "colores", "tanda-2", "traslado"];
    return privadas.map((r) => ({ source: `/${r}/:path*`, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }))
      .concat(privadas.map((r) => ({ source: `/${r}`, headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] })));
  },
};
export default config;
