import { isNoindex } from "@/lib/settings";
import { siteUrl } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function robots() {
  const blocked = await isNoindex().catch(() => true);
  if (blocked) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: `${await siteUrl()}/sitemap.xml`,
  };
}
