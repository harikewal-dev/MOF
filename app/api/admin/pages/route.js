import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { slugify, cleanPageHtml } from "@/lib/text";

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const rows = await many("SELECT id, slug, title, status, noindex, source, updated_at, updated_by, length(html) AS size FROM pages WHERE site_id = $1 ORDER BY slug = 'home' DESC, slug", [site.id]);
  return json({ pages: rows });
});

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "publisher");
  const b = await body(request);
  if (b.duplicateOf) {
    // Copy of an existing page, saved as a hidden draft at <slug>-copy (or -copy-2 …).
    const src = await one("SELECT * FROM pages WHERE id = $1 AND site_id = $2", [b.duplicateOf, site.id]);
    if (!src) throw new HttpError(404, "Page not found.");
    let slug = `${src.slug === "home" ? "home" : src.slug}-copy`.slice(0, 180);
    for (let i = 2; await one("SELECT 1 FROM pages WHERE site_id = $1 AND slug = $2", [site.id, slug]); i++) slug = `${src.slug}-copy-${i}`;
    const page = await one(
      `INSERT INTO pages (slug, title, meta_title, meta_description, html, head_html, status, noindex, source, updated_by, site_id, focus_keyword, page_css, ai_content, review_hash, reviewed_by, reviewed_at, review_note)
       VALUES ($1,$2,$3,$4,$5,$6,'draft',true,'copy',$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [slug, `${src.title} (copy)`.slice(0, 200), src.meta_title, src.meta_description, src.pending_html ?? src.html, src.head_html, user.email, site.id, src.focus_keyword || "", src.page_css || "",
       !!src.ai_content, src.pending_html == null ? src.review_hash : null, src.reviewed_by, src.reviewed_at, src.review_note || ""]
    );
    return json({ id: page.id });
  }
  const slug = slugify(b.slug || b.title);
  if (!slug) throw new HttpError(400, "Give the page a title or slug.");
  if (await one("SELECT 1 FROM pages WHERE site_id = $1 AND slug = $2", [site.id, slug])) throw new HttpError(409, "This site already has a page at that address.");
  const title = String(b.title || slug).slice(0, 200);
  const html = b.html || `<section class="page-hero"><div class="wrap"><div class="hero-text"><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${title.replace(/</g, "&lt;")}</li></ol></nav><h1>${title.replace(/</g, "&lt;")}</h1><p class="lead">Write the opening paragraph here.</p></div></div></section>`;
  const page = await one(
    `INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, updated_by, site_id, focus_keyword, ai_content) VALUES ($1,$2,$3,$4,$5,'draft',$6,$7,$8,$9,$10) RETURNING id`,
    [slug, title, String(b.meta_title || title).slice(0, 200), String(b.meta_description || "").slice(0, 400), cleanPageHtml(html), b.source === "ai" ? "ai" : "manual", user.email, site.id, String(b.focus_keyword || "").slice(0, 120), b.source === "ai"]
  );
  return json({ id: page.id });
});
