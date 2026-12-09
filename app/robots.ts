import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/app/lib/site";

/** /robots.txt: allow all crawlers (except the private desk) and point them to the sitemap. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/desk" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
