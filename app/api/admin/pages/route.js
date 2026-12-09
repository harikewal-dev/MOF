import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { slugify, cleanPageHtml } from "@/lib/text";

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const rows = await many("SELECT id, slug, title, status, noindex, source, updated_at, updated_by FROM pages WHERE site_id = $1 ORDER BY slug = 'home' DESC, slug", [site.id]);
  return json({ pages: rows });
});

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "publisher");
  const b = await body(request);
  const slug = slugify(b.slug || b.title);
  if (!slug) throw new HttpError(400, "Give the page a title or slug.");
  if (await one("SELECT 1 FROM pages WHERE site_id = $1 AND slug = $2", [site.id, slug])) throw new HttpError(409, "This site already has a page at that address.");
  const title = String(b.title || slug).slice(0, 200);
  const html = b.html || `<section class="page-hero"><div class="wrap"><div class="hero-text"><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${title.replace(/</g, "&lt;")}</li></ol></nav><h1>${title.replace(/</g, "&lt;")}</h1><p class="lead">Write the opening paragraph here.</p></div></div></section>`;
  const page = await one(
    `INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, updated_by, site_id) VALUES ($1,$2,$3,$4,$5,'draft','manual',$6,$7) RETURNING id`,
    [slug, title, title, String(b.meta_description || ""), cleanPageHtml(html), user.email, site.id]
  );
  return json({ id: page.id });
});
