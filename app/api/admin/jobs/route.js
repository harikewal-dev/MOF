import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";
import { normalizeJob } from "@/lib/jobs";

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const jobs = await many(`SELECT j.id, j.slug, j.title, j.department, j.location_type, j.employment_type, j.status, j.updated_at,
    (SELECT count(*)::int FROM job_applications a WHERE a.job_id = j.id) AS applications FROM jobs j WHERE j.site_id = $1 ORDER BY j.status = 'open' DESC, j.updated_at DESC`, [site.id]);
  return json({ jobs });
});

export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const j = normalizeJob(await body(request));
  if (!j.title) throw new HttpError(400, "Add a job title.");
  let slug = j.slug, n = 2;
  while (await one("SELECT 1 FROM jobs WHERE site_id = $2 AND slug = $1", [slug, site.id])) slug = `${j.slug}-${n++}`;
  const row = await one(
    `INSERT INTO jobs (slug, title, department, location_type, location, employment_type, summary, description_html, apply_method, apply_url, status, site_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'draft',$11) RETURNING id`,
    [slug, j.title, j.department, j.location_type, j.location, j.employment_type, j.summary, j.description_html, j.apply_method, j.apply_url, site.id]
  );
  return json({ id: row.id });
});
