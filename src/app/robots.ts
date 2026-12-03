import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://humanly.ai";

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/humanizer", "/detector", "/pricing", "/login", "/signup"],
        disallow: ["/api/", "/dashboard", "/history", "/detector/history", "/settings"],
      },
    ],
    sitemap: `${baseUrl.replace(/\/$/, "")}/sitemap.xml`,
  };
}
