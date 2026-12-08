import { many } from "@/lib/db";
import { siteUrl } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const base = siteUrl();
  const [pages, posts, jobs] = await Promise.all([
    many("SELECT slug, updated_at FROM pages WHERE status='published' AND noindex = false AND slug NOT IN ('404','thank-you')"),
    many("SELECT slug, updated_at FROM posts WHERE status='published' AND (published_at IS NULL OR published_at <= now())"),
    many("SELECT slug, updated_at FROM jobs WHERE status='open'"),
  ]);
  return [
    ...pages.map((p) => ({ url: p.slug === "home" ? base : `${base}/${p.slug}`, lastModified: p.updated_at, priority: p.slug === "home" ? 1 : 0.7 })),
    { url: `${base}/blog`, lastModified: new Date(), priority: 0.6 },
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updated_at, priority: 0.5 })),
    { url: `${base}/careers`, lastModified: new Date(), priority: 0.4 },
    ...jobs.map((j) => ({ url: `${base}/jobs/${j.slug}`, lastModified: j.updated_at, priority: 0.4 })),
  ];
}
