import { many } from "@/lib/db";
import { siteUrl } from "@/lib/content";
import { currentSite } from "@/lib/site";
import { postUrl } from "@/lib/urls";

export const dynamic = "force-dynamic";

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** RSS feed at the WordPress address /feed/, for readers and services that follow the blog. */
export async function GET() {
  const base = await siteUrl();
  const site = await currentSite();
  const posts = await many(
    "SELECT slug, title, excerpt, published_at, author_name FROM posts WHERE site_id = $1 AND status='published' AND (published_at IS NULL OR published_at <= now()) ORDER BY published_at DESC NULLS LAST LIMIT 30",
    [site.id]
  ).catch(() => []);
  const items = posts
    .map((p) => `<item><title>${esc(p.title)}</title><link>${base}${postUrl(p.slug)}</link><guid isPermaLink="true">${base}${postUrl(p.slug)}</guid>${p.published_at ? `<pubDate>${new Date(p.published_at).toUTCString()}</pubDate>` : ""}<dc:creator>${esc(p.author_name || "Medical Office Force")}</dc:creator><description>${esc(p.excerpt)}</description></item>`)
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>${esc(site.name)}</title><link>${base}/</link><atom:link href="${base}/feed/" rel="self" type="application/rss+xml"/><description>Guides for independent practices on billing, care management and AI.</description><language>en-US</language>${items}</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}
