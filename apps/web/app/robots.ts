import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/", "/contacto", "/privacidad", "/docs"], disallow: ["/inicio", "/entrar", "/empresa", "/taller", "/flota", "/portal", "/admin", "/registro", "/api", "/perfil"] },
    sitemap: "https://tallerix.mx/sitemap.xml",
  };
}
