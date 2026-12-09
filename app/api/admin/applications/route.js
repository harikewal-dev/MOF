import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, query } from "@/lib/db";

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const rows = await many("SELECT * FROM job_applications WHERE site_id = $1 ORDER BY created_at DESC LIMIT 1000", [site.id]);
  return json({ applications: rows });
});

export const PUT = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const { id, status } = await body(request);
  if (!["new", "reviewing", "interview", "rejected", "hired"].includes(status)) throw new HttpError(400, "Unknown status.");
  await query("UPDATE job_applications SET status = $2 WHERE id = $1 AND site_id = $3", [id, status, site.id]);
  return json({ ok: true });
});
