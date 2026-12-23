import type { MetadataRoute } from "next";
import { env } from "@/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      allow: "/",
      disallow: "/*/dashboard", // @if auth
      userAgent: "*",
    },
    sitemap: new URL("/sitemap.xml", env.NEXT_PUBLIC_HOST_URL).href,
  };
}
