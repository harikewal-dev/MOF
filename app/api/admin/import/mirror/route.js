import { requireSite, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { many, query } from "@/lib/db";
import { blobEnabled, mirrorImagesInHtml, mirrorImage } from "@/lib/blob";
import { getSetting, setSetting } from "@/lib/settings";

export const maxDuration = 300;

/** Copies every image still served by the old WordPress site (pages, navigation logos, posts) to Vercel Blob. */
export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "admin");
  const S = site.id;
  if (!blobEnabled()) throw new HttpError(400, "Connect Vercel Blob first (BLOB_READ_WRITE_TOKEN).");
  let pages = 0, posts = 0;
  for (const p of await many("SELECT id, html FROM pages WHERE site_id = $1 AND html LIKE '%/wp-content/uploads/%'", [S])) {
    const html = await mirrorImagesInHtml(p.html, undefined, S);
    if (html !== p.html) { await query("UPDATE pages SET html = $2 WHERE id = $1", [p.id, html]); pages++; }
  }
  for (const p of await many("SELECT id, body_html, featured_image FROM posts WHERE site_id = $1 AND (body_html LIKE '%/wp-content/uploads/%' OR featured_image LIKE '%/wp-content/uploads/%') LIMIT 40", [S])) {
    const html = await mirrorImagesInHtml(p.body_html, undefined, S);
    const img = p.featured_image.includes("/wp-content/uploads/") ? await mirrorImage(p.featured_image, S) : p.featured_image;
    await query("UPDATE posts SET body_html = $2, featured_image = $3 WHERE id = $1", [p.id, html, img]);
    posts++;
  }
  const nav = await getSetting("navigation", S);
  const navJson = JSON.stringify(nav);
  const navNew = await mirrorImagesInHtml(navJson.replace(/\\\//g, "/"), undefined, S);
  if (navNew !== navJson) await setSetting("navigation", JSON.parse(navNew), S);
  const left = await many("SELECT count(*)::int AS n FROM posts WHERE site_id = $1 AND (body_html LIKE '%/wp-content/uploads/%' OR featured_image LIKE '%/wp-content/uploads/%')", [S]);
  return json({ ok: true, pages, posts, postsRemaining: left[0].n });
});
