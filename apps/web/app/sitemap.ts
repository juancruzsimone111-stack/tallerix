import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/contacto", "/docs", "/privacidad"].map((r) => ({ url: `https://tallerix.mx${r}`, changeFrequency: "weekly", priority: r ? 0.6 : 1 }));
}
