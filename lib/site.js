import { cache } from "react";
import { cookies, headers } from "next/headers";
import { many, one } from "./db";

/**
 * Multiple websites from one dashboard.
 * - The public site is picked by the address it is opened on (Host header). Unknown addresses
 *   (the vercel.app address, localhost) show the default site: Medical Office Force.
 * - A signed-in team member can preview a site before its domain points here (preview cookie).
 * - The dashboard works on the site chosen in the site switcher (mof_site cookie), checked against the user's access.
 */
export const DEFAULT_SITE_ID = 1;
const PREVIEW_COOKIE = "mof_preview_site";
export const ADMIN_SITE_COOKIE = "mof_site";

let cached = { at: 0, sites: null };

/** All sites, cached for 30 seconds per server instance (saving a site clears it). */
export async function allSites() {
  if (cached.sites && Date.now() - cached.at < 30_000) return cached.sites;
  const sites = await many("SELECT * FROM sites ORDER BY is_default DESC, name").catch(() => []);
  cached = { at: Date.now(), sites: sites.length ? sites : [fallbackSite()] };
  return cached.sites;
}
export function clearSiteCache() {
  cached = { at: 0, sites: null };
}

function fallbackSite() {
  return { id: DEFAULT_SITE_ID, slug: "medical-office-force", name: "Medical Office Force", domains: [], status: "live", is_default: true, theme: { mode: "mof" } };
}

export const normalizeHost = (h) => String(h || "").toLowerCase().split(",")[0].trim().replace(/:\d+$/, "").replace(/^www\./, "");

export async function siteForHost(host) {
  const sites = await allSites();
  const h = normalizeHost(host);
  const hit = sites.find((s) => s.status !== "archived" && (s.domains || []).some((d) => normalizeHost(d) === h));
  return hit || sites.find((s) => s.is_default) || sites[0];
}

/** The site the current public request is for. */
export const currentSite = cache(async () => {
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "";
  const site = await siteForHost(host);
  // Preview: only on the default site's addresses, so a client domain can never be made to show another site.
  if (site.is_default) {
    const jar = await cookies();
    const pid = Number(jar.get(PREVIEW_COOKIE)?.value || 0);
    if (pid && pid !== site.id) {
      const { getUser, canUseSite } = await import("./auth");
      const user = await getUser();
      const sites = await allSites();
      const preview = sites.find((s) => s.id === pid && s.status !== "archived");
      if (preview && user && canUseSite(user, preview.id)) return { ...preview, previewing: true };
    }
  }
  return site;
});

export async function currentSiteId() {
  return (await currentSite()).id;
}

/** The public web address of a site: its first domain, or SITE_URL for the default site. */
export function siteBaseUrl(site) {
  const d = (site?.domains || [])[0];
  if (d && !site?.previewing) return `https://${String(d).replace(/^https?:\/\//, "").replace(/\/+$/, "")}`;
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Whether search engines may index this site. */
export function siteIndexable(site) {
  if (!site || site.previewing) return false;
  if (site.is_default) return process.env.SITE_INDEXABLE === "true";
  return site.status === "live" && (site.domains || []).length > 0 && site.theme?.indexable !== false;
}

export async function getSiteById(id) {
  return (await allSites()).find((s) => s.id === Number(id)) || null;
}

export { PREVIEW_COOKIE };

/** Site counts for the Sites page. */
export async function siteStats() {
  return many(
    `SELECT s.id,
            (SELECT count(*)::int FROM pages p WHERE p.site_id = s.id) AS pages,
            (SELECT count(*)::int FROM posts p WHERE p.site_id = s.id) AS posts,
            (SELECT count(*)::int FROM leads l WHERE l.site_id = s.id) AS leads
     FROM sites s`
  );
}

export async function siteBySlug(slug) {
  return one("SELECT * FROM sites WHERE slug = $1", [slug]);
}
