import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, many, query } from "@/lib/db";
import { slugify, cleanPageHtml } from "@/lib/text";

const PROTECTED = new Set(["home", "404", "book-demo"]);

export const GET = handler(async (request, { params }) => {
  await requireApiUser(request, "editor");
  const { id } = await params;
  const page = await one("SELECT * FROM pages WHERE id = $1", [id]);
  if (!page) throw new HttpError(404, "Page not found.");
  const versions = await many("SELECT id, note, created_by, created_at FROM page_versions WHERE page_id = $1 ORDER BY created_at DESC LIMIT 30", [id]);
  return json({ page, versions });
});

export const PUT = handler(async (request, { params }) => {
  const user = await requireApiUser(request, "publisher");
  const { id } = await params;
  const b = await body(request);
  const cur = await one("SELECT * FROM pages WHERE id = $1", [id]);
  if (!cur) throw new HttpError(404, "Page not found.");
  const slug = PROTECTED.has(cur.slug) ? cur.slug : slugify(b.slug || cur.slug);
  await query(
    `INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [cur.id, cur.title, cur.meta_title, cur.meta_description, cur.html, String(b.note || "Before edit").slice(0, 200), user.email]
  );
  await query(
    `UPDATE pages SET slug=$2, title=$3, meta_title=$4, meta_description=$5, html=$6, status=$7, noindex=$8, updated_at=now(), updated_by=$9 WHERE id=$1`,
    [id, slug, String(b.title ?? cur.title).slice(0, 200), String(b.meta_title ?? cur.meta_title).slice(0, 200), String(b.meta_description ?? cur.meta_description).slice(0, 400),
     cleanPageHtml(b.html ?? cur.html), b.status === "draft" ? "draft" : "published", !!(b.noindex ?? cur.noindex), user.email]
  );
  if (slug !== cur.slug) {
    await query("INSERT INTO redirects (source, destination) VALUES ($1,$2) ON CONFLICT (source) DO UPDATE SET destination = EXCLUDED.destination", [`/${cur.slug}`, `/${slug}`]);
  }
  return json({ ok: true, slug });
});

export const DELETE = handler(async (request, { params }) => {
  await requireApiUser(request, "admin");
  const { id } = await params;
  const cur = await one("SELECT slug FROM pages WHERE id = $1", [id]);
  if (cur && PROTECTED.has(cur.slug)) throw new HttpError(400, "This page is required and cannot be deleted.");
  await query("DELETE FROM pages WHERE id = $1", [id]);
  return json({ ok: true });
});
