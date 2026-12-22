import { reviewRequired } from "@/lib/review";
import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, many, query, getPool } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { cleanDomains, assertDomainsFree } from "@/lib/site-admin";

/** Name, domains and status of a site (team admins). Archive keeps everything; DELETE below removes a site for good. */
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
    if (b.status === "live" && cur.status !== "live" && (await reviewRequired(cur.id))) {
      // Pages written by the AI website builder (or by Claude elsewhere) need a clinician's sign-off before the site goes public.
      const unsigned = await many(
        `SELECT title FROM pages WHERE site_id = $1 AND status = 'published' AND ai_content
           AND (review_hash IS NULL OR review_hash <> encode(sha256(convert_to(html, 'UTF8')), 'hex')) ORDER BY slug LIMIT 50`, [cur.id]);
      if (unsigned.length) throw new HttpError(409, `Before this site goes live, a clinician reviewer must sign off ${unsigned.length} page${unsigned.length > 1 ? "s" : ""} written by Claude: ${unsigned.slice(0, 6).map((p) => p.title).join(", ")}${unsigned.length > 6 ? "…" : ""}. Open each page (Pages) and use "Sign off & publish", or switch off the rule under Settings → Compliance.`);
    }
    status = b.status;
  }
  const theme = { ...cur.theme };
  if (b.indexable !== undefined) theme.indexable = !!b.indexable;
  if (b.about !== undefined) theme.about = String(b.about).slice(0, 1000);
  await query("UPDATE sites SET name = $2, domains = $3, status = $4, theme = $5, updated_at = now() WHERE id = $1", [id, name, domains, status, JSON.stringify(theme)]);
  clearSiteCache();
  return json({ ok: true });
});

/**
 * Delete a website for good (MOF team admins): its pages, page history, posts, jobs, files list, redirects and settings.
 * The person types the site's name to confirm. The main site can't be deleted, and a site that has received leads or
 * job applications can only be archived, so no enquiry is lost. Its domains are released from hosting first.
 */
export const DELETE = handler(async (request, { params }) => {
  await requireTeam(request, "admin");
  const { id } = await params;
  const site = await one("SELECT * FROM sites WHERE id = $1", [id]);
  if (!site) throw new HttpError(404, "Site not found.");
  if (site.is_default) throw new HttpError(400, "Medical Office Force is the main site and can't be deleted.");
  const b = await body(request).catch(() => ({}));
  if (String(b.confirm || "").trim() !== site.name.trim()) throw new HttpError(400, `Type the site's name (${site.name}) to confirm.`);
  const kept = await one(
    "SELECT (SELECT count(*) FROM leads WHERE site_id = $1)::int AS leads, (SELECT count(*) FROM job_applications WHERE site_id = $1)::int AS apps",
    [site.id]
  );
  if (kept.leads || kept.apps) {
    throw new HttpError(409, `${site.name} has ${kept.leads} lead(s) and ${kept.apps} job application(s). Archive it instead, so they are kept.`);
  }

  // Free its domains on the hosting side (best effort: the site goes either way).
  try {
    const { awsHosting, awsConfig, releaseCertificate } = await import("@/lib/aws-hosting");
    if (awsHosting()) {
      if (site.theme?.aws?.certArn) await releaseCertificate(awsConfig(), site.theme.aws.certArn);
    } else if (site.domains?.length) {
      const { getHostingConfig, removeDomain } = await import("@/lib/vercel");
      const cfg = await getHostingConfig();
      if (cfg.connected) for (const d of site.domains) await removeDomain(cfg, d).catch(() => {});
    }
  } catch {}

  // One transaction on one connection: everything goes, or nothing does.
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    for (const t of ["pages", "posts", "jobs", "media", "redirects", "settings"]) {
      await client.query(`DELETE FROM ${t} WHERE site_id = $1`, [site.id]);
    }
    await client.query("UPDATE users SET site_ids = array_remove(site_ids, $1::int) WHERE site_ids IS NOT NULL AND $1::int = ANY(site_ids)", [site.id]);
    await client.query("DELETE FROM sites WHERE id = $1", [site.id]);
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
  clearSiteCache();
  return json({ ok: true });
});
