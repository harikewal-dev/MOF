import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { createSite, cleanDomains } from "@/lib/site-admin";
import { originOf, discover, importPage, finishImport, assertStorage } from "@/lib/site-import";

export const maxDuration = 300;

/**
 * Import an existing website exactly as it is (MOF team admins), one step per request:
 *  start  {url, name?, siteId?} → finds every page; creates the site (or refreshes an imported one)
 *  page   {siteId, path}        → copies one page and the files it uses
 *  finish {siteId}              → archive redirects, thank-you page
 */
export const POST = handler(async (request) => {
  const user = await requireTeam(request, "admin");
  const b = await body(request);

  if (b.step === "start") {
    assertStorage();
    const origin = originOf(b.url);
    let site;
    let updated = false;
    if (!b.siteId) {
      // Like WordPress's importer, importing the same website again updates the site already made from it,
      // page by page, instead of creating a second copy.
      const host = new URL(origin).host.toLowerCase().replace(/^www\./, "");
      const same = await one(
        `SELECT id, name, theme FROM sites
         WHERE regexp_replace(lower(theme->'import'->>'origin'), '^https?://(www\\.)?', '') = $1
            OR $1 = ANY(SELECT regexp_replace(d, '^www\\.', '') FROM unnest(domains) d)
         ORDER BY (theme->>'mode' = 'snapshot') DESC, id LIMIT 1`,
        [host]
      );
      if (same && same.theme?.mode !== "snapshot") {
        throw new HttpError(409, `${host} already belongs to the website "${same.name}", which wasn't imported. Remove the domain from it first.`);
      }
      if (same) { b.siteId = same.id; updated = true; }
    }
    const paths = await discover(origin).catch((e) => { throw new HttpError(400, `Couldn't read ${origin}: ${e.message}`); });
    if (b.siteId) {
      site = await one("SELECT * FROM sites WHERE id = $1", [b.siteId]);
      if (!site || site.theme?.mode !== "snapshot") throw new HttpError(404, "That site wasn't imported.");
      // Refresh: stylesheets are copied again (they're rewritten while copying); images and scripts are reused.
      await query("DELETE FROM media WHERE site_id = $1 AND source_url LIKE '%.css'", [site.id]);
    } else {
      const host = new URL(origin).hostname.toLowerCase();
      const name = String(b.name || "").trim() || host.replace(/^www\./, "");
      site = await createSite({ name, domains: [], start: "blank", user: user.email });
      await query("DELETE FROM pages WHERE site_id = $1", [site.id]);
      // The site keeps its own domain; it only shows here once the domain's DNS points to this platform.
      let domains = [];
      try { domains = cleanDomains([host, host.startsWith("www.") ? host.slice(4) : `www.${host}`]); } catch {}
      const taken = await one("SELECT name FROM sites WHERE id <> $1 AND domains && $2::text[]", [site.id, domains]);
      await query("UPDATE sites SET domains = $2 WHERE id = $1", [site.id, taken ? [] : domains]);
    }
    const theme = { mode: "snapshot", import: { origin, paths, at: new Date().toISOString(), by: user.email }, about: site.theme?.about || "" };
    await query("UPDATE sites SET theme = $2, updated_at = now() WHERE id = $1", [site.id, JSON.stringify(theme)]);
    clearSiteCache();
    return json({ siteId: site.id, name: site.name, updated, origin, paths });
  }

  const site = await one("SELECT * FROM sites WHERE id = $1", [b.siteId]);
  if (!site || site.theme?.mode !== "snapshot") throw new HttpError(404, "That site wasn't imported.");
  const origin = site.theme.import.origin;

  if (b.step === "page") {
    const path = String(b.path || "/");
    if (!path.startsWith("/") || path.startsWith("//")) throw new HttpError(400, "Bad path.");
    return json(await importPage(site, origin, path));
  }
  if (b.step === "finish") {
    const r = await finishImport(site, origin);
    await query("UPDATE sites SET theme = theme || $2 WHERE id = $1", [site.id, JSON.stringify({ import: { ...site.theme.import, done: new Date().toISOString(), pages: r.pages } })]);
    clearSiteCache();
    return json(r);
  }
  throw new HttpError(400, "Unknown step.");
});
