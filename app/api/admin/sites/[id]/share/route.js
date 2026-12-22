import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, many, query } from "@/lib/db";
import { hashToken, newToken } from "@/lib/share";

/** Private preview links for a draft site (MOF team). GET lists them, POST makes one (link shown once), DELETE ?link=ID turns one off. */
async function siteOf(id) {
  const site = await one("SELECT id, name, is_default, status FROM sites WHERE id = $1", [Number(id) || 0]);
  if (!site) throw new HttpError(404, "Site not found.");
  if (site.is_default) throw new HttpError(400, "Medical Office Force is already public; share its address instead.");
  return site;
}

export const GET = handler(async (request, { params }) => {
  await requireTeam(request, "publisher");
  const site = await siteOf((await params).id);
  const links = await many("SELECT id, label, expires_at, created_by, created_at, revoked_at, views, last_view FROM share_links WHERE site_id = $1 ORDER BY created_at DESC LIMIT 50", [site.id]);
  return json({ links });
});

export const POST = handler(async (request, { params }) => {
  const user = await requireTeam(request, "publisher");
  const site = await siteOf((await params).id);
  const b = await body(request);
  const days = [1, 3, 7, 14, 30].includes(Number(b.days)) ? Number(b.days) : 7;
  const token = newToken();
  await query("INSERT INTO share_links (site_id, token_hash, label, expires_at, created_by) VALUES ($1,$2,$3, now() + make_interval(days => $4), $5)",
    [site.id, hashToken(token), String(b.label || "").trim().slice(0, 100), days, user.email]);
  const origin = (process.env.SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
  return json({ url: `${origin}/share/${token}/`, days });
});

export const DELETE = handler(async (request, { params }) => {
  await requireTeam(request, "publisher");
  const site = await siteOf((await params).id);
  const link = Number(new URL(request.url).searchParams.get("link") || 0);
  await query("UPDATE share_links SET revoked_at = now() WHERE id = $1 AND site_id = $2 AND revoked_at IS NULL", [link, site.id]);
  return json({ ok: true });
});
