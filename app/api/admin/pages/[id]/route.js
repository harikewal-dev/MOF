import { requireSite, isTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, many, query } from "@/lib/db";
import { slugify, cleanPageHtml } from "@/lib/text";

/**
 * Imported websites are complete pages with their own scripts. The MOF team may change those scripts;
 * a client login may edit the page, but can't add scripts that weren't there.
 */
function safeHtml(next, prev, site, user) {
  if (site.theme?.mode !== "snapshot") return cleanPageHtml(next);
  if (isTeam(user)) return cleanPageHtml(next, { allowScripts: true });
  const scripts = (h) => new Set(String(h).match(/<script\b[\s\S]*?<\/script>/gi) || []);
  const before = scripts(prev);
  for (const tag of scripts(next)) if (!before.has(tag)) throw new HttpError(403, "Only the Medical Office Force team can add scripts to this website.");
  if (/\son[a-z]+\s*=/i.test(String(next).replace(/<script\b[\s\S]*?<\/script>/gi, "")) && !/\son[a-z]+\s*=/i.test(String(prev))) throw new HttpError(403, "Only the Medical Office Force team can add scripts to this website.");
  return String(next);
}

const PROTECTED = new Set(["home", "404", "request-a-demo"]);

/** SEO extras: focus keyword, canonical address (https:// or /path), page-only CSS and structured data (JSON-LD). */
function extras(b, cur) {
  const canonical = String(b.canonical_url ?? cur.canonical_url ?? "").trim().slice(0, 500);
  if (canonical && !/^(https:\/\/[^\s"'<>]+|\/[^\s"'<>]*)$/.test(canonical)) throw new HttpError(400, "The canonical address must start with https:// or /.");
  const css = String(b.page_css ?? cur.page_css ?? "").slice(0, 60000);
  if (/<\/?(script|style)\b/i.test(css)) throw new HttpError(400, "Page CSS takes CSS rules only, without <style> or <script> tags.");
  const ld = String(b.head_html ?? cur.head_html ?? "").trim().slice(0, 30000);
  if (ld) { try { JSON.parse(ld); } catch { throw new HttpError(400, "Structured data must be valid JSON (JSON-LD), for example {\"@context\": \"https://schema.org\", ...}."); } }
  return { focus: String(b.focus_keyword ?? cur.focus_keyword ?? "").trim().slice(0, 120), canonical, css, ld };
}

export const GET = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "editor");
  const { id } = await params;
  const page = await one("SELECT * FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!page) throw new HttpError(404, "Page not found.");
  const versions = await many("SELECT id, note, created_by, created_at FROM page_versions WHERE page_id = $1 ORDER BY created_at DESC LIMIT 30", [id]);
  return json({ page, versions });
});

export const PUT = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "publisher");
  const { id } = await params;
  const b = await body(request);
  const cur = await one("SELECT * FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!cur) throw new HttpError(404, "Page not found.");
  const slug = PROTECTED.has(cur.slug) ? cur.slug : slugify(b.slug || cur.slug);
  if (slug !== cur.slug && await one("SELECT 1 FROM pages WHERE site_id = $1 AND slug = $2 AND id <> $3", [site.id, slug, id])) throw new HttpError(409, "Another page on this site uses that address.");
  await query(
    `INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [cur.id, cur.title, cur.meta_title, cur.meta_description, cur.html, String(b.note || "Before edit").slice(0, 200), user.email]
  );
  const x = extras(b, cur);
  await query(
    `UPDATE pages SET slug=$2, title=$3, meta_title=$4, meta_description=$5, html=$6, status=$7, noindex=$8, updated_at=now(), updated_by=$9,
       focus_keyword=$10, canonical_url=$11, page_css=$12, head_html=$13 WHERE id=$1`,
    [id, slug, String(b.title ?? cur.title).slice(0, 200), String(b.meta_title ?? cur.meta_title).slice(0, 200), String(b.meta_description ?? cur.meta_description).slice(0, 400),
     safeHtml(b.html ?? cur.html, cur.html, site, user), b.status === "draft" ? "draft" : "published", !!(b.noindex ?? cur.noindex), user.email,
     x.focus, x.canonical, x.css, x.ld]
  );
  if (slug !== cur.slug) {
    await query("INSERT INTO redirects (source, destination, site_id) VALUES ($1,$2,$3) ON CONFLICT (site_id, source) DO UPDATE SET destination = EXCLUDED.destination", [`/${cur.slug}`, `/${slug}/`, site.id]);
  }
  return json({ ok: true, slug });
});

export const DELETE = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "admin");
  const { id } = await params;
  const cur = await one("SELECT slug FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!cur) throw new HttpError(404, "Page not found.");
  if (cur && PROTECTED.has(cur.slug)) throw new HttpError(400, "This page is required and cannot be deleted.");
  await query("DELETE FROM pages WHERE id = $1 AND site_id = $2", [id, site.id]);
  return json({ ok: true });
});
