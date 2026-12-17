import type { NextConfig } from "next";
const config: NextConfig = {
  // Fotos de evidencia: se comprimen en el celular (~400 KB c/u); 4 MB deja margen sin pasar el límite de Vercel (4.5 MB).
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};
export default config;
