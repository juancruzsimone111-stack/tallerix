import type { MetadataRoute } from "next";
import { VIDEOS } from "@/lib/videos";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/contacto", "/docs", "/privacidad", "/videos", ...VIDEOS.map((v) => `/videos/${v.slug}`)].map((r) => ({ url: `https://tallerix.mx${r}`, changeFrequency: "weekly", priority: r ? 0.6 : 1 }));
}
