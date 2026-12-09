import { one } from "@/lib/db";
import { serveAsset } from "@/lib/asset-route";

export const dynamic = "force-dynamic";

/** Public website files of one site by number, for the dashboard's page preview (/api/site-asset/3/wp-content/…). */
export async function GET(request, { params }) {
  const { site: id, path } = await params;
  const site = await one("SELECT id, theme FROM sites WHERE id = $1", [Number(id) || 0]);
  if (!site || !["wp-content", "wp-includes"].includes(path[0])) return new Response("Not found", { status: 404 });
  return serveAsset(path[0], path.slice(1), site);
}
