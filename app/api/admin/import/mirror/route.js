import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { many, query } from "@/lib/db";
import { blobEnabled, mirrorImagesInHtml, mirrorImage } from "@/lib/blob";
import { getSetting, setSetting } from "@/lib/settings";

export const maxDuration = 300;

/** Copies every image still served by the old WordPress site (pages, navigation logos, posts) to Vercel Blob. */
export const POST = handler(async (request) => {
  await requireApiUser(request, "admin");
  if (!blobEnabled()) throw new HttpError(400, "Connect Vercel Blob first (BLOB_READ_WRITE_TOKEN).");
  let pages = 0, posts = 0;
  for (const p of await many("SELECT id, html FROM pages WHERE html LIKE '%/wp-content/uploads/%'")) {
    const html = await mirrorImagesInHtml(p.html);
    if (html !== p.html) { await query("UPDATE pages SET html = $2 WHERE id = $1", [p.id, html]); pages++; }
  }
  for (const p of await many("SELECT id, body_html, featured_image FROM posts WHERE body_html LIKE '%/wp-content/uploads/%' OR featured_image LIKE '%/wp-content/uploads/%' LIMIT 40")) {
    const html = await mirrorImagesInHtml(p.body_html);
    const img = p.featured_image.includes("/wp-content/uploads/") ? await mirrorImage(p.featured_image) : p.featured_image;
    await query("UPDATE posts SET body_html = $2, featured_image = $3 WHERE id = $1", [p.id, html, img]);
    posts++;
  }
  const nav = await getSetting("navigation");
  const navJson = JSON.stringify(nav);
  const navNew = await mirrorImagesInHtml(navJson.replace(/\\\//g, "/"));
  if (navNew !== navJson) await setSetting("navigation", JSON.parse(navNew));
  const left = await many("SELECT count(*)::int AS n FROM posts WHERE body_html LIKE '%/wp-content/uploads/%' OR featured_image LIKE '%/wp-content/uploads/%'");
  return json({ ok: true, pages, posts, postsRemaining: left[0].n });
});
