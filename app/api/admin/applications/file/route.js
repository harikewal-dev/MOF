import { requireSite, HttpError } from "@/lib/auth";
import { one } from "@/lib/db";
import { privateLink } from "@/lib/storage";

/** Opens an applicant's CV through a 5-minute link (CVs are private files). */
export async function GET(request) {
  try {
    const { site } = await requireSite(request, "editor");
    const id = Number(new URL(request.url).searchParams.get("id"));
    const a = await one("SELECT resume_url FROM job_applications WHERE id = $1 AND site_id = $2", [id, site.id]);
    if (!a?.resume_url) throw new HttpError(404, "No CV for this application.");
    return Response.redirect(await privateLink(a.resume_url), 302);
  } catch (e) {
    return new Response(e.message || "Not available", { status: e.status || 500 });
  }
}
