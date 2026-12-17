import type { MetadataRoute } from "next";

/** La web app se instala en el celular como una app (PWA). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tallerix",
    short_name: "Tallerix",
    description: "El mantenimiento de tu auto. Sin sorpresas.",
    start_url: "/inicio",
    scope: "/",
    display: "standalone",
    background_color: "#4F46E5",
    theme_color: "#4F46E5",
    lang: "es-MX",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
