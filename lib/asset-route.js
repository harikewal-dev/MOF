import { one } from "./db";
import { currentSite } from "./site";
import { readStored } from "./storage";

/**
 * /wp-content/… and /wp-includes/… on any site: the copy kept in storage, served from the site's own address
 * (so stylesheets find their fonts and images by relative path, exactly as on the old server).
 * For an imported site, a file the import didn't catch is copied the first time it's asked for, while the old server is still reachable.
 */
export async function serveAsset(dir, path, siteOverride) {
  const site = siteOverride || (await currentSite());
  const rel = `/${dir}/` + path.map(decodeURIComponent).join("/");
  const origin = site.theme?.import?.origin || "";
  let hit = origin ? await one("SELECT url, content_type FROM media WHERE site_id = $1 AND source_url = $2", [site.id, origin + rel]) : null;
  if (!hit) {
    hit = await one(
      "SELECT url, content_type FROM media WHERE site_id = $3 AND (source_url LIKE '%' || $1 OR source_url LIKE '%' || $2) ORDER BY id LIMIT 1",
      [rel, rel.replace(/-\d+x\d+(\.[a-z0-9]+)$/i, "$1"), site.id]
    ).catch(() => null);
  }
  if (!hit && site.theme?.mode === "snapshot" && origin && /\.(css|js|png|jpe?g|gif|webp|svg|avif|ico|woff2?|ttf|otf|eot|json)$/i.test(rel)) {
    const { copyAsset } = await import("./site-import");
    const url = await copyAsset(site.id, origin, rel).catch(() => null);
    if (url) hit = { url };
  }
  if (!hit?.url) return new Response("Not found", { status: 404 });
  // Images can simply move to storage; stylesheets, scripts and fonts are passed through so relative paths and fonts keep working.
  if (/\.(png|jpe?g|gif|webp|avif|svg|ico|mp4|webm|pdf)$/i.test(rel) && site.theme?.mode !== "snapshot") {
    return new Response(null, { status: 301, headers: { Location: hit.url, "cache-control": "public, max-age=86400" } });
  }
  const res = await readStored(hit.url).catch(() => null);
  if (!res?.ok) return new Response("Not found", { status: 404 });
  return new Response(res.body, {
    status: 200,
    headers: {
      "content-type": res.headers.get("content-type") || hit.content_type || "application/octet-stream",
      "cache-control": "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=86400",
      "access-control-allow-origin": "*",
    },
  });
}
