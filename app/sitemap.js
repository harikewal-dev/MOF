import { many } from "@/lib/db";
import { siteUrl } from "@/lib/content";
import { currentSiteId } from "@/lib/site";
import { pageUrl, postUrl, categoryUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

/** Every public address, in the same trailing-slash form the WordPress site used. */
export default async function sitemap() {
  const base = await siteUrl();
  const sid = await currentSiteId();
  const [pages, posts, jobs, cats] = await Promise.all([
    many("SELECT slug, updated_at FROM pages WHERE site_id = $1 AND status='published' AND noindex = false AND slug NOT IN ('404','thank-you')", [sid]),
    many("SELECT slug, updated_at FROM posts WHERE site_id = $1 AND status='published' AND (published_at IS NULL OR published_at <= now())", [sid]),
    many("SELECT slug, updated_at FROM jobs WHERE site_id = $1 AND status='open'", [sid]),
    many("SELECT c AS name, max(updated_at) AS updated_at FROM posts, unnest(categories) c WHERE site_id = $1 AND status='published' GROUP BY c", [sid]),
  ]);
  const proof = await many("SELECT value FROM settings WHERE site_id = $1 AND key = 'proof'", [sid]).catch(() => []);
  const hasCases = (proof[0]?.value?.caseStudies || []).some((c) => c.published);
  const pageSlugs = new Set(pages.map((p) => p.slug));
  const { currentSite } = await import("@/lib/site");
  // An imported website has exactly its own pages (no built-in blog or careers pages).
  if ((await currentSite()).theme?.mode === "snapshot") {
    return pages.filter((p) => p.slug !== "thank-you").map((p) => ({ url: base + pageUrl(p.slug), lastModified: p.updated_at, priority: p.slug === "home" ? 1 : 0.6 }));
  }
  return [
    ...pages.map((p) => ({ url: base + pageUrl(p.slug), lastModified: p.updated_at, priority: p.slug === "home" ? 1 : 0.7 })),
    ...(pageSlugs.has("blog") ? [] : [{ url: `${base}/blog/`, lastModified: new Date(), priority: 0.6 }]),
    ...(pageSlugs.has("careers") ? [] : [{ url: `${base}/careers/`, lastModified: new Date(), priority: 0.4 }]),
    ...posts.filter((p) => !pageSlugs.has(p.slug)).map((p) => ({ url: base + postUrl(p.slug), lastModified: p.updated_at, priority: 0.5 })),
    ...cats.map((c) => ({ url: base + categoryUrl(c.name), lastModified: c.updated_at, priority: 0.3 })),
    ...(hasCases ? [{ url: `${base}/case-studies/`, lastModified: new Date(), priority: 0.6 }] : []),
    ...jobs.map((j) => ({ url: `${base}/jobs/${j.slug}/`, lastModified: j.updated_at, priority: 0.4 })),
  ];
}
