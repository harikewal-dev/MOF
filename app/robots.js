import { isNoindex, siteUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function robots() {
  const blocked = await isNoindex().catch(() => true);
  if (blocked) return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
