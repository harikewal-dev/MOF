import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";

export const GET = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "editor");
  const { id } = await params;
  if (!(await one("SELECT 1 FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]))) throw new HttpError(404, "Page not found.");
  const vid = new URL(request.url).searchParams.get("version");
  const v = await one("SELECT * FROM page_versions WHERE id = $1 AND page_id = $2", [vid, id]);
  if (!v) throw new HttpError(404, "Version not found.");
  return json({ version: v });
});

export const POST = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "publisher");
  const { id } = await params;
  if (!(await one("SELECT 1 FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]))) throw new HttpError(404, "Page not found.");
  const { versionId } = await body(request);
  const v = await one("SELECT * FROM page_versions WHERE id = $1 AND page_id = $2", [versionId, id]);
  if (!v) throw new HttpError(404, "Version not found.");
  const cur = await one("SELECT * FROM pages WHERE id = $1", [id]);
  await query("INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)",
    [id, cur.title, cur.meta_title, cur.meta_description, cur.html, "Before restore", user.email]);
  await query("UPDATE pages SET title=$2, meta_title=$3, meta_description=$4, html=$5, updated_at=now(), updated_by=$6 WHERE id=$1",
    [id, v.title, v.meta_title, v.meta_description, v.html, user.email]);
  return json({ ok: true });
});
