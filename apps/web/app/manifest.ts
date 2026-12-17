import type { MetadataRoute } from "next";

/** La web app se instala en el celular como una app (PWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tallerix",
    short_name: "Tallerix",
    description: "Mantenimiento con precio cerrado. El taller cobra cuando tú apruebas.",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    background_color: "#F5F3EE",
    theme_color: "#F5F3EE",
    lang: "es-MX",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
