import { requireSite, hasRole, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { normalizePost } from "@/lib/posts";

export const GET = handler(async (request) => {
  const { site, user } = await requireSite(request, "editor");
  const sp = new URL(request.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q");
  const params = [site.id];
  let where = "site_id = $1";
  if (["draft", "pending"].includes(status)) { params.push(status); where += ` AND status = $${params.length}`; }
  if (status === "published") where += " AND status = 'published' AND (published_at IS NULL OR published_at <= now())";
  if (status === "scheduled") where += " AND status = 'published' AND published_at > now()";
  if (q) { params.push(`%${q}%`); where += ` AND (title ILIKE $${params.length} OR slug ILIKE $${params.length})`; }
  const order = status === "scheduled" ? "published_at ASC" : "updated_at DESC";
  const posts = await many(`SELECT id, slug, title, CASE WHEN status = 'published' AND published_at > now() THEN 'scheduled' ELSE status END AS status, source, author_name, categories, published_at, updated_at, ai_content FROM posts WHERE ${where} ORDER BY ${order} LIMIT 500`, params);
  const counts = await many("SELECT CASE WHEN status = 'published' AND published_at > now() THEN 'scheduled' ELSE status END AS status, count(*)::int AS n FROM posts WHERE site_id = $1 GROUP BY 1", [site.id]);
  return json({ posts, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])), canPublish: hasRole(user, "publisher") });
});

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "editor");
  const b = await body(request);
  const p = normalizePost({ title: b.title || "Untitled post", body_format: "markdown", author_name: b.author_name || user.name || site.name, ...b });
  if (!p.slug) throw new HttpError(400, "Add a title.");
  let slug = p.slug, n = 2;
  while (await one("SELECT 1 FROM posts WHERE site_id = $2 AND slug = $1", [slug, site.id])) slug = `${p.slug}-${n++}`;
  const row = await one(
    `INSERT INTO posts (slug, title, excerpt, body_format, body_markdown, body_html, featured_image, featured_alt, author_name, categories, tags, meta_title, meta_description, status, source, created_by, site_id, ai_content)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',$14,$15,$16,$17) RETURNING id`,
    [slug, p.title, p.excerpt, p.body_format, p.body_markdown, p.body_html, p.featured_image, p.featured_alt, p.author_name, p.categories, p.tags, p.meta_title, p.meta_description, b.source === "ai" ? "ai" : "manual", user.email, site.id, b.source === "ai"]
  );
  return json({ id: row.id });
});
