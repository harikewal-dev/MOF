import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/settings";
import { encrypt } from "@/lib/crypto";
import { getHostingConfig, testHosting } from "@/lib/vercel";
import { awsHosting, awsConfig } from "@/lib/aws-hosting";

/** Vercel connection used to add client domains automatically (MOF team admins only). */
export const GET = handler(async (request) => {
  await requireTeam(request, "admin");
  if (awsHosting()) {
    const a = awsConfig();
    return json({ provider: "aws", connected: a.connected, region: a.region, appHost: a.appHost, listener: a.listenerArn ? a.listenerArn.replace(/^(.{30}).+(.{12})$/, "$1…$2") : "", apexIps: a.apexIps });
  }
  const cfg = await getHostingConfig();
  return json({ provider: "vercel", project: cfg.project, teamId: cfg.teamId, connected: cfg.connected, source: cfg.source });
});

export const PUT = handler(async (request) => {
  await requireTeam(request, "admin");
  const b = await body(request);
  const cur = await getSetting("hosting", 1);
  const next = { ...cur, project: String(b.project || "").trim().slice(0, 100), teamId: String(b.teamId || "").trim().slice(0, 100) };
  if (b.disconnect) next.tokenEnc = "";
  if (b.token) next.tokenEnc = encrypt(String(b.token).trim());
  const cfg = { token: b.token ? String(b.token).trim() : (await getHostingConfig()).token, project: next.project, teamId: next.teamId };
  cfg.connected = !!(cfg.token && cfg.project);
  let project = null;
  if (cfg.connected && !b.disconnect) {
    project = await testHosting(cfg).catch((e) => { throw new HttpError(400, `Could not reach the Vercel project: ${e.message}`); });
  }
  await setSetting("hosting", next, 1);
  return json({ ok: true, project });
});
