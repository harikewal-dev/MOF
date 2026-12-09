import { serveAsset } from "@/lib/asset-route";

export const dynamic = "force-dynamic";

export async function GET(request, { params }) {
  const { path } = await params;
  return serveAsset("wp-includes", path);
}
