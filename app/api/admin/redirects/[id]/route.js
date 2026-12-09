import { requireSite } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { query } from "@/lib/db";

export const DELETE = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "publisher");
  const { id } = await params;
  await query("DELETE FROM redirects WHERE id = $1 AND site_id = $2", [id, site.id]);
  return json({ ok: true });
});
