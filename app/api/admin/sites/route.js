import { requireApiUser, requireTeam, canUseSite } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { createSite, listSitesWithStats } from "@/lib/site-admin";

/** Sites list (team: all sites; client logins: their own) and creating a site (team admins). */
export const GET = handler(async (request) => {
  const user = await requireApiUser(request, "editor");
  const sites = (await listSitesWithStats()).filter((s) => canUseSite(user, s.id));
  return json({ sites: sites.map((s) => ({ ...s, theme: { mode: s.theme?.mode || "mof", about: s.theme?.about || "", domainCheck: s.theme?.domainCheck || null } })) });
});

export const POST = handler(async (request) => {
  const user = await requireTeam(request, "admin");
  const b = await body(request);
  const site = await createSite({ name: String(b.name || "").trim(), slug: b.slug, domains: b.domains, start: ["blank", "mof", "copy-pages"].includes(b.start) ? b.start : "blank", brand: b.brand, user: user.email });
  return json({ id: site.id });
});
