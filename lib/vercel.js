import { getSetting } from "./settings";
import { decrypt } from "./crypto";
import { HttpError } from "./auth";

/**
 * Connects client domains to this Vercel project, so nobody has to open Vercel for each new site.
 * Needs a Vercel access token and the project name (Settings → Hosting, MOF team only),
 * or VERCEL_API_TOKEN / VERCEL_PROJECT_ID / VERCEL_TEAM_ID in the environment.
 */
const API = () => (process.env.VERCEL_API_URL || "https://api.vercel.com").replace(/\/$/, "");

export async function getHostingConfig() {
  const s = await getSetting("hosting", 1);
  const token = decrypt(s.tokenEnc) || process.env.VERCEL_API_TOKEN || "";
  const project = String(s.project || process.env.VERCEL_PROJECT_ID || "").trim();
  const teamId = String(s.teamId || process.env.VERCEL_TEAM_ID || "").trim();
  return { token, project, teamId, connected: !!(token && project), source: s.tokenEnc ? "dashboard" : process.env.VERCEL_API_TOKEN ? "environment" : "none" };
}

async function call(cfg, method, path, body) {
  if (!cfg.connected) throw new HttpError(400, "Connect Vercel first: Settings → Hosting (MOF team).");
  const url = new URL(API() + path);
  if (cfg.teamId) url.searchParams.set("teamId", cfg.teamId);
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const code = data?.error?.code || "";
    const msg = data?.error?.message || `Vercel error ${res.status}`;
    const e = new HttpError(res.status === 403 || res.status === 401 ? 400 : res.status === 409 ? 409 : 502, res.status === 401 || res.status === 403 ? "Vercel refused the access token. Create a new one in Vercel → Account Settings → Tokens (scope: your team) and paste it in Settings → Hosting." : msg);
    e.code = code;
    e.status = e.status || 502;
    throw e;
  }
  return data;
}

const P = (cfg) => `/projects/${encodeURIComponent(cfg.project)}`;

/** Checks the token and project, for the Settings page. */
export async function testHosting(cfg) {
  const p = await call(cfg, "GET", `/v9${P(cfg)}`);
  return { name: p.name, id: p.id };
}

/** Adds a domain to the project. "redirectTo" makes it a permanent redirect (bare domain → www). Already added is fine. */
export async function addDomain(cfg, name, redirectTo) {
  try {
    return await call(cfg, "POST", `/v10${P(cfg)}/domains`, redirectTo ? { name, redirect: redirectTo, redirectStatusCode: 308 } : { name });
  } catch (e) {
    if (e.code === "domain_already_in_use" || /already (in use|assigned|exists)/i.test(e.message)) {
      const existing = await call(cfg, "GET", `/v9${P(cfg)}/domains/${encodeURIComponent(name)}`).catch(() => null);
      if (existing) return existing;
      throw new HttpError(409, `${name} is already connected to another Vercel project or account. Remove it there first, or verify ownership with the TXT record Vercel shows.`);
    }
    throw e;
  }
}

export async function removeDomain(cfg, name) {
  await call(cfg, "DELETE", `/v9${P(cfg)}/domains/${encodeURIComponent(name)}`).catch((e) => {
    if (!/not.?found/i.test(e.message)) throw e;
  });
}

const apex = (d) => d.replace(/^www\./, "");
const isApex = (d) => d.split(".").length === 2 || /\.(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(d) && d.split(".").length === 3;

/**
 * What the client must set at their registrar for one domain, and whether it already works.
 * Bare domains use an A record; subdomains like www use a CNAME.
 */
export async function domainStatus(cfg, name) {
  const [project, config] = await Promise.all([
    call(cfg, "GET", `/v9${P(cfg)}/domains/${encodeURIComponent(name)}`).catch((e) => ({ missing: true, error: e.message })),
    call(cfg, "GET", `/v6/domains/${encodeURIComponent(name)}/config`).catch(() => ({})),
  ]);
  const records = [];
  const root = isApex(name);
  if (root) {
    const ips = (config.recommendedIPv4 || []).find((r) => r.rank === 1)?.value || ["76.76.21.21"];
    for (const ip of [].concat(ips)) records.push({ type: "A", name: "@", value: ip });
  } else {
    const cname = (config.recommendedCNAME || []).find((r) => r.rank === 1)?.value || "cname.vercel-dns.com";
    records.push({ type: "CNAME", name: name.slice(0, name.length - apex(name).length - 1) || "www", value: String(cname).replace(/\.$/, "") });
  }
  for (const v of project.verification || []) records.push({ type: v.type, name: v.domain, value: v.value, note: "proves you own the domain" });
  const dnsOk = config.misconfigured === false;
  const verified = project.verified !== false && !project.missing;
  return {
    name,
    added: !project.missing,
    verified,
    dnsOk,
    ready: !project.missing && verified && dnsOk,
    redirect: project.redirect || null,
    records,
    error: project.missing ? project.error : "",
  };
}

/** Asks Vercel to check the ownership record again. */
export async function verifyDomain(cfg, name) {
  return call(cfg, "POST", `/v9${P(cfg)}/domains/${encodeURIComponent(name)}/verify`).catch(() => null);
}

/** For a site: "www.example.com" also gets "example.com" redirecting to it, and the reverse. */
export function domainPair(primary) {
  const d = String(primary || "").toLowerCase();
  if (!d) return [];
  if (d.startsWith("www.")) return [{ name: d }, { name: apex(d), redirect: d }];
  if (isApex(d)) return [{ name: d }, { name: `www.${d}`, redirect: d }];
  return [{ name: d }];
}
