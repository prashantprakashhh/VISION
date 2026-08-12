import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: ["/", "/about", "/pricing", "/contact", "/privacy", "/terms", "/ai-transparency"], disallow: ["/student/", "/teacher/", "/admin/", "/api/"] }] };
}
