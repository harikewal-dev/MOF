import { requireSite } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { importPostsPage } from "@/lib/wp";

export const maxDuration = 300;

export const POST = handler(async (request) => {
  const { user, site } = await requireSite(request, "admin");
  const b = await body(request);
  return json(await importPostsPage({ wpUrl: b.wpUrl, page: Number(b.page) || 1, perPage: 10, copyImages: b.copyImages !== false, user: user.email, siteId: site.id }));
});
