import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/reservar", "/privacidad", "/aviso-legal", "/condiciones", "/cookies"].map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : p === "/reservar" ? 0.9 : 0.3 }));
}
