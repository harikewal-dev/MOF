import { one } from "@/lib/db";
import { currentSiteId } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Old WordPress image and file addresses (/wp-content/uploads/...), still linked from other sites and
 * Google Images, go to the copy kept in this site's file storage.
 */
export async function GET(request, { params }) {
  const { path } = await params;
  const rel = "/wp-content/" + path.map(decodeURIComponent).join("/");
  const hit = await one(
    "SELECT url FROM media WHERE site_id = $3 AND (source_url LIKE '%' || $1 OR source_url LIKE '%' || $2) ORDER BY id LIMIT 1",
    [rel, rel.replace(/-\d+x\d+(\.[a-z0-9]+)$/i, "$1"), await currentSiteId()]
  ).catch(() => null);
  if (hit?.url) return Response.redirect(hit.url, 301);
  return new Response("Not found", { status: 404 });
}
