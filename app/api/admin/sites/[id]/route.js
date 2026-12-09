import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { cleanDomains, assertDomainsFree } from "@/lib/site-admin";

/** Name, domains and status of a site (team admins). Sites are archived, never deleted, so nothing is lost by mistake. */
export const PUT = handler(async (request, { params }) => {
  await requireTeam(request, "admin");
  const { id } = await params;
  const cur = await one("SELECT * FROM sites WHERE id = $1", [id]);
  if (!cur) throw new HttpError(404, "Site not found.");
  const b = await body(request);
  const name = String(b.name ?? cur.name).trim().slice(0, 120) || cur.name;
  let domains = cur.domains;
  if (b.domains !== undefined) {
    domains = cleanDomains(b.domains);
    if (!cur.is_default) await assertDomainsFree(domains, cur.id);
  }
  let status = cur.status;
  if (b.status !== undefined) {
    if (!["draft", "live", "archived"].includes(b.status)) throw new HttpError(400, "Unknown status.");
    if (cur.is_default && b.status !== "live") throw new HttpError(400, "Medical Office Force is the main site and stays live.");
    if (b.status === "live" && !cur.is_default && !domains.length) throw new HttpError(400, "Add the site's domain before making it live.");
    status = b.status;
  }
  const theme = { ...cur.theme };
  if (b.indexable !== undefined) theme.indexable = !!b.indexable;
  if (b.about !== undefined) theme.about = String(b.about).slice(0, 1000);
  await query("UPDATE sites SET name = $2, domains = $3, status = $4, theme = $5, updated_at = now() WHERE id = $1", [id, name, domains, status, JSON.stringify(theme)]);
  clearSiteCache();
  return json({ ok: true });
});
