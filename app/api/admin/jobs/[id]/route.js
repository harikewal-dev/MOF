import { requireSite, hasRole, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, many, query } from "@/lib/db";
import { normalizeJob } from "@/lib/jobs";

export const GET = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "editor");
  const { id } = await params;
  const job = await one("SELECT * FROM jobs WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!job) throw new HttpError(404, "Job not found.");
  const applications = await many("SELECT id, name, email, phone, linkedin, resume_url, status, created_at FROM job_applications WHERE job_id = $1 ORDER BY created_at DESC", [id]);
  return json({ job, applications });
});

export const PUT = handler(async (request, { params }) => {
  const { user, site } = await requireSite(request, "editor");
  const { id } = await params;
  const b = await body(request);
  const cur = await one("SELECT * FROM jobs WHERE id = $1 AND site_id = $2", [id, site.id]);
  if (!cur) throw new HttpError(404, "Job not found.");
  const status = ["open", "closed", "draft"].includes(b.status) ? b.status : cur.status;
  if ((status === "open" || cur.status === "open") && !hasRole(user, "publisher")) throw new HttpError(403, "Only publishers and admins can open, close or edit live jobs.");
  let j;
  try { j = normalizeJob(b, cur); } catch (e) { throw new HttpError(400, e.message); }
  if (status === "open" && j.apply_method === "link" && !j.apply_url) throw new HttpError(400, "Add the application link, or switch to the built-in form.");
  if (status === "open" && !j.description_html) throw new HttpError(400, "Add a job description before opening the role.");
  if (j.slug !== cur.slug && await one("SELECT 1 FROM jobs WHERE site_id = $3 AND slug = $1 AND id <> $2", [j.slug, id, site.id])) throw new HttpError(409, "Another job uses that URL slug.");
  await query(
    `UPDATE jobs SET slug=$2, title=$3, department=$4, location_type=$5, location=$6, employment_type=$7, summary=$8, description_html=$9,
       apply_method=$10, apply_url=$11, status=$12, posted_at = CASE WHEN $12 = 'open' AND status <> 'open' THEN now() ELSE posted_at END, updated_at=now() WHERE id=$1`,
    [id, j.slug, j.title, j.department, j.location_type, j.location, j.employment_type, j.summary, j.description_html, j.apply_method, j.apply_url, status]
  );
  return json({ ok: true, status, slug: j.slug });
});

export const DELETE = handler(async (request, { params }) => {
  const { site } = await requireSite(request, "publisher");
  const { id } = await params;
  await query("DELETE FROM jobs WHERE id = $1 AND site_id = $2", [id, site.id]);
  return json({ ok: true });
});
