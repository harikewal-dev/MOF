import { one } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Load balancer health check: the app is up and can reach the database. */
export async function GET() {
  try {
    await one("SELECT 1 AS ok");
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
