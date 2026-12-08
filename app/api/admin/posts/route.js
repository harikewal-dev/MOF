import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { normalizePost } from "@/lib/posts";

export const GET = handler(async (request) => {
  await requireApiUser(request, "editor");
  const sp = new URL(request.url).searchParams;
  const status = sp.get("status");
  const q = sp.get("q");
  const params = [];
  let where = "true";
  if (["draft", "pending", "published"].includes(status)) { params.push(status); where += ` AND status = $${params.length}`; }
  if (q) { params.push(`%${q}%`); where += ` AND (title ILIKE $${params.length} OR slug ILIKE $${params.length})`; }
  const posts = await many(`SELECT id, slug, title, status, source, author_name, categories, published_at, updated_at FROM posts WHERE ${where} ORDER BY updated_at DESC LIMIT 500`, params);
  const counts = await many("SELECT status, count(*)::int AS n FROM posts GROUP BY status");
  return json({ posts, counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) });
});

export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "editor");
  const b = await body(request);
  const p = normalizePost({ title: b.title || "Untitled post", body_format: "markdown", author_name: b.author_name || user.name || "Medical Office Force", ...b });
  if (!p.slug) throw new HttpError(400, "Add a title.");
  let slug = p.slug, n = 2;
  while (await one("SELECT 1 FROM posts WHERE slug = $1", [slug])) slug = `${p.slug}-${n++}`;
  const row = await one(
    `INSERT INTO posts (slug, title, excerpt, body_format, body_markdown, body_html, featured_image, featured_alt, author_name, categories, tags, meta_title, meta_description, status, source, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'draft',$14,$15) RETURNING id`,
    [slug, p.title, p.excerpt, p.body_format, p.body_markdown, p.body_html, p.featured_image, p.featured_alt, p.author_name, p.categories, p.tags, p.meta_title, p.meta_description, b.source === "ai" ? "ai" : "manual", user.email]
  );
  return json({ id: row.id });
});
