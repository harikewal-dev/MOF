import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { slugify, cleanPageHtml } from "@/lib/text";

export const GET = handler(async (request) => {
  await requireApiUser(request, "editor");
  const rows = await many("SELECT id, slug, title, status, noindex, source, updated_at, updated_by FROM pages ORDER BY slug = 'home' DESC, slug");
  return json({ pages: rows });
});

export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "publisher");
  const b = await body(request);
  const slug = slugify(b.slug || b.title);
  if (!slug) throw new HttpError(400, "Give the page a title or slug.");
  const title = String(b.title || slug).slice(0, 200);
  const html = b.html || `<section class="page-hero"><div class="wrap"><div class="hero-text"><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${title.replace(/</g, "&lt;")}</li></ol></nav><h1>${title.replace(/</g, "&lt;")}</h1><p class="lead">Write the opening paragraph here.</p></div></div></section>`;
  const page = await one(
    `INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, updated_by) VALUES ($1,$2,$3,$4,$5,'draft','manual',$6) RETURNING id`,
    [slug, title, title, String(b.meta_description || ""), cleanPageHtml(html), user.email]
  );
  return json({ id: page.id });
});
