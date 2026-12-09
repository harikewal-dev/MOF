import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { cleanDomains, assertDomainsFree } from "@/lib/site-admin";
import { getHostingConfig, addDomain, removeDomain, domainStatus, verifyDomain, domainPair } from "@/lib/vercel";
import { awsHosting, awsConfig, awsDomainStatus, requestCertificate, releaseCertificate } from "@/lib/aws-hosting";

export const maxDuration = 60;

async function load(id) {
  const site = await one("SELECT * FROM sites WHERE id = $1", [id]);
  if (!site) throw new HttpError(404, "Site not found.");
  if (site.is_default) throw new HttpError(400, "Medical Office Force's own domain is managed in Vercel directly.");
  return site;
}

/** Domain status: DNS records to set at the registrar, and whether each domain works yet. */
export const GET = handler(async (request, { params }) => {
  await requireTeam(request, "admin");
  const { id } = await params;
  const site = await load(id);
  if (awsHosting()) {
    const acfg = awsConfig();
    if (!acfg.connected) return json({ connected: false, provider: "aws", domains: (site.domains || []).map((d) => ({ name: d })) });
    const st = await awsDomainStatus(acfg, site);
    await query("UPDATE sites SET theme = theme || $2 WHERE id = $1", [site.id, JSON.stringify({ domainCheck: { ready: st.ready, at: new Date().toISOString(), pending: st.domains.filter((d) => !d.ready).map((d) => d.name) } })]);
    clearSiteCache();
    return json({ connected: true, provider: "aws", ...st });
  }
  const cfg = await getHostingConfig();
  const domains = site.domains || [];
  if (!cfg.connected) return json({ connected: false, domains: domains.map((d) => ({ name: d })) });
  const list = await Promise.all(domains.map((d) => domainStatus(cfg, d)));
  // Remember the result so the Sites list can show it without asking Vercel for every site.
  const ready = list.length > 0 && list.every((d) => d.ready);
  await query("UPDATE sites SET theme = theme || $2 WHERE id = $1", [site.id, JSON.stringify({ domainCheck: { ready, at: new Date().toISOString(), pending: list.filter((d) => !d.ready).map((d) => d.name) } })]);
  clearSiteCache();
  return json({ connected: true, domains: list, ready });
});

/**
 * action "connect": save the domain on the site and add it (plus www / bare redirect) to Vercel.
 * action "recheck": ask Vercel to verify again. action "remove": take a domain off the site and Vercel.
 */
export const POST = handler(async (request, { params }) => {
  await requireTeam(request, "admin");
  const { id } = await params;
  const site = await load(id);
  const b = await body(request);
  if (awsHosting()) return awsAction(site, b);
  const cfg = await getHostingConfig();
  if (b.action === "connect") {
    const [primary] = cleanDomains([b.domain]);
    if (!primary) throw new HttpError(400, "Enter the domain, for example www.smithfamilymed.com.");
    const pair = domainPair(primary);
    const names = pair.map((p) => p.name);
    await assertDomainsFree(names, site.id);
    if (cfg.connected) for (const p of pair) await addDomain(cfg, p.name, p.redirect);
    const domains = [...new Set([...names, ...(site.domains || []).filter((d) => !names.includes(d))])];
    await query("UPDATE sites SET domains = $2, updated_at = now() WHERE id = $1", [site.id, domains]);
    clearSiteCache();
    return json({ ok: true, domains, vercel: cfg.connected });
  }
  if (b.action === "sync") {
    // Domains saved before Vercel was connected: add them now (the bare/www partner of the main address redirects to it).
    if (!cfg.connected) throw new HttpError(400, "Connect Vercel first: Settings → Hosting.");
    const pair = domainPair(site.domains?.[0]);
    for (const d of site.domains || []) {
      const st = await domainStatus(cfg, d);
      if (!st.added) await addDomain(cfg, d, pair.find((p) => p.name === d)?.redirect);
    }
    return json({ ok: true });
  }
  if (b.action === "recheck") {
    if (cfg.connected) for (const d of site.domains || []) await verifyDomain(cfg, d);
    return json({ ok: true });
  }
  if (b.action === "remove") {
    const name = String(b.domain || "").toLowerCase();
    if (!(site.domains || []).includes(name)) throw new HttpError(404, "That domain is not on this site.");
    if (cfg.connected) await removeDomain(cfg, name);
    const domains = site.domains.filter((d) => d !== name);
    const status = domains.length ? site.status : site.status === "live" ? "draft" : site.status;
    await query("UPDATE sites SET domains = $2, status = $3, updated_at = now() WHERE id = $1", [site.id, domains, status]);
    clearSiteCache();
    return json({ ok: true, domains });
  }
  throw new HttpError(400, "Unknown action.");
});

/** Same actions on AWS: one ACM certificate per site covering all its domains. */
async function awsAction(site, b) {
  const cfg = awsConfig();
  const saveCert = async (domains) => {
    if (site.theme?.aws?.certArn) await releaseCertificate(cfg, site.theme.aws.certArn);
    const certArn = cfg.connected && domains.length ? await requestCertificate(cfg, domains, site.slug) : null;
    await query("UPDATE sites SET domains = $2, theme = theme || $3, updated_at = now() WHERE id = $1", [site.id, domains, JSON.stringify({ aws: { certArn, names: domains } })]);
    clearSiteCache();
    return certArn;
  };
  if (b.action === "connect") {
    const [primary] = cleanDomains([b.domain]);
    if (!primary) throw new HttpError(400, "Enter the domain, for example www.smithfamilymed.com.");
    const names = domainPair(primary).map((p) => p.name);
    await assertDomainsFree(names, site.id);
    const domains = [...new Set([...names, ...(site.domains || []).filter((d) => !names.includes(d))])];
    await saveCert(domains);
    return json({ ok: true, domains, vercel: false, aws: cfg.connected });
  }
  if (b.action === "sync" || b.action === "recheck") {
    if (b.action === "sync" || !site.theme?.aws?.certArn) await saveCert(site.domains || []);
    return json({ ok: true });
  }
  if (b.action === "remove") {
    const name = String(b.domain || "").toLowerCase();
    if (!(site.domains || []).includes(name)) throw new HttpError(404, "That domain is not on this site.");
    const domains = site.domains.filter((d) => d !== name);
    await saveCert(domains);
    if (!domains.length && site.status === "live") await query("UPDATE sites SET status = 'draft' WHERE id = $1", [site.id]);
    return json({ ok: true, domains });
  }
  throw new HttpError(400, "Unknown action.");
}
