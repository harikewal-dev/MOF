import { requireSite } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { importJobs } from "@/lib/wp";

export const maxDuration = 120;

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "admin");
  const b = await body(request);
  return json(await importJobs({ wpUrl: b.wpUrl, user: user.email, siteId: site.id }));
});
