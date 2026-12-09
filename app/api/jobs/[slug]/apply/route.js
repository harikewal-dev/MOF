import { one } from "@/lib/db";
import { currentSiteId } from "@/lib/site";
import { json } from "@/lib/api";
import { blobEnabled } from "@/lib/blob";
import { uploadPrivate } from "@/lib/storage";

export const maxDuration = 30;
const MAX = 5 * 1024 * 1024;

export async function POST(request, { params }) {
  const { slug } = await params;
  const job = await one("SELECT id, title, status, site_id FROM jobs WHERE site_id = $1 AND slug = $2", [await currentSiteId(), slug]);
  if (!job || job.status !== "open") return json({ error: "This role is no longer accepting applications." }, 404);
  const fd = await request.formData();
  const v = (k, max = 300) => String(fd.get(k) || "").trim().slice(0, max);
  if (v("website")) return json({ error: "Unable to process this request." }, 400);
  const name = v("name", 120), email = v("email", 254).toLowerCase();
  if (name.length < 2) return json({ error: "Please enter your name." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ error: "Please enter a valid email address." }, 400);
  if (!fd.get("consent")) return json({ error: "Please tick the consent box." }, 400);
  let resumeUrl = "";
  const file = fd.get("resume");
  if (file && typeof file === "object" && file.size > 0) {
    if (file.size > MAX) return json({ error: "Please upload a file under 5 MB." }, 400);
    if (!/\.(pdf|docx?)$/i.test(file.name || "")) return json({ error: "Please upload a PDF or Word file." }, 400);
    if (!blobEnabled()) return json({ error: "File uploads are not set up yet. Please paste a link to your CV in the LinkedIn field instead." }, 400);
    resumeUrl = await uploadPrivate(`cv-${slug}-${file.name}`, Buffer.from(await file.arrayBuffer()), file.type || undefined);
  }
  await one(
    `INSERT INTO job_applications (job_id, job_title, name, email, phone, linkedin, resume_url, cover_letter, site_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [job.id, job.title, name, email, v("phone", 50), v("linkedin", 300), resumeUrl, v("cover_letter", 3000), job.site_id]
  );
  return json({ ok: true });
}
