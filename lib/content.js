import { cache } from "react";
import { one, many, query } from "./db";
import { getSetting, isNoindex } from "./settings";
import { currentSite, siteBaseUrl } from "./site";
import { withSlash } from "./urls";

export const getNavigation = cache(async () => getSetting("navigation"));
export const getTracking = cache(async () => getSetting("tracking"));
export const getSeo = cache(async () => getSetting("seo"));
export const getNoindex = cache(async () => isNoindex());

/** The public address of the site being viewed, e.g. https://www.medicalofficeforce.com */
export const siteUrl = cache(async () => siteBaseUrl(await currentSite()));
const sid = async () => (await currentSite()).id;

export const getPage = cache(async (slug) => one("SELECT * FROM pages WHERE site_id = $1 AND slug = $2", [await sid(), slug]));

export async function findRedirect(path) {
  const clean = "/" + String(path || "").replace(/^\/+|\/+$/g, "");
  const r = await one("SELECT * FROM redirects WHERE site_id = $1 AND (source = $2 OR source = $3)", [await sid(), clean, clean + "/"]);
  if (r) query("UPDATE redirects SET hits = hits + 1 WHERE id = $1", [r.id]).catch(() => {});
  return r;
}

export async function pageMetadata({ title, description, path, noindex = false, image, type = "website", canonical }) {
  const seo = await getSeo();
  const globalNoindex = await getNoindex();
  const base = await siteUrl();
  const url = base + (path === "/" ? "/" : withSlash(path));
  const canon = /^https:\/\//.test(canonical || "") ? canonical : /^\//.test(canonical || "") ? base + canonical : url;
  const img = image || seo.defaultOgImage || "/assets/og-image.png";
  return {
    title,
    description,
    metadataBase: new URL(base),
    alternates: { canonical: canon },
    robots: globalNoindex || noindex
      ? { index: false, follow: false }
      : { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    openGraph: { title, description, url, siteName: seo.siteName, type, images: [{ url: img }] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}

export const PER_PAGE = 12;

export async function listPublishedPosts({ category, page = 1 }) {
  const params = [await sid()];
  let where = "site_id = $1 AND status = 'published' AND (published_at IS NULL OR published_at <= now())";
  if (category) {
    params.push(category);
    where += ` AND EXISTS (SELECT 1 FROM unnest(categories) c WHERE lower(c) = lower($${params.length}))`;
  }
  const total = Number((await one(`SELECT count(*) FROM posts WHERE ${where}`, params)).count);
  params.push(PER_PAGE, (page - 1) * PER_PAGE);
  const posts = await many(
    `SELECT id, slug, title, excerpt, featured_image, featured_alt, categories, published_at, author_name
     FROM posts WHERE ${where} ORDER BY published_at DESC NULLS LAST, id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  return { posts, total, pages: Math.max(1, Math.ceil(total / PER_PAGE)) };
}

export async function listCategories() {
  return many(
    `SELECT c AS name, count(*)::int AS n FROM posts, unnest(categories) c
     WHERE site_id = $1 AND status = 'published' GROUP BY c ORDER BY n DESC, c`,
    [await sid()]
  );
}

export function formatDate(d) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "America/New_York" });
}
