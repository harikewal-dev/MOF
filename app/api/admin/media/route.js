import { del } from "@vercel/blob";
import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one, query } from "@/lib/db";
import { blobEnabled } from "@/lib/blob";
import { kindOf } from "@/lib/files";

/** Files & media library: list, save details after an upload, rename, delete. */
export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const u = new URL(request.url);
  const q = (u.searchParams.get("q") || "").trim();
  const kind = u.searchParams.get("kind") || "";
  const rows = await many(
    `SELECT id, url, filename, title, content_type, size, uploaded_by, source_url, created_at FROM media
     WHERE site_id = $2 AND ($1 = '' OR filename ILIKE '%' || $1 || '%' OR title ILIKE '%' || $1 || '%')
     ORDER BY created_at DESC LIMIT 500`,
    [q, site.id]
  );
  const files = rows
    .map((r) => ({ ...r, kind: kindOf(r.content_type, r.filename || r.url)?.kind || "other", fromWordPress: !!r.source_url }))
    .filter((r) => !kind || r.kind === kind);
  return json({ files, blob: blobEnabled() });
});

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "editor");
  const b = await body(request);
  const url = String(b.url || "");
  if (!/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(url)) throw new HttpError(400, "That is not a file from this site's storage.");
  const row = await one(
    "INSERT INTO media (url, filename, title, content_type, size, uploaded_by, site_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
    [url, String(b.filename || "").slice(0, 200), String(b.title || b.filename || "").slice(0, 200), String(b.contentType || "").slice(0, 120), Number(b.size) || 0, user.email, site.id]
  );
  return json({ ok: true, id: row.id });
});

export const PUT = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const b = await body(request);
  await query("UPDATE media SET title = $2 WHERE id = $1 AND site_id = $3", [Number(b.id), String(b.title || "").slice(0, 200), site.id]);
  return json({ ok: true });
});

/** Deletes the file for good (admins only). Pages that still link to it will show a broken link. */
export const DELETE = handler(async (request) => {
  const { site } = await requireSite(request, "admin");
  const id = Number(new URL(request.url).searchParams.get("id"));
  const row = await one("SELECT id, url FROM media WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!row) throw new HttpError(404, "File not found.");
  if (blobEnabled() && /\.blob\.vercel-storage\.com\//.test(row.url)) await del(row.url).catch(() => {});
  await query("DELETE FROM media WHERE id = $1", [id]);
  return json({ ok: true });
});
