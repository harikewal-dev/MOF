import { requireSite, isTeam, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { query } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { cleanPageHtml } from "@/lib/text";

/**
 * The design of the site being edited (for sites with their own design): stylesheet, fonts, header, footer, favicon.
 * Site admins may change these. Code that runs in the browser (head code, end-of-page code) is for the MOF team only.
 */
export const GET = handler(async (request) => {
  const { user, site } = await requireSite(request, "editor");
  return json({ site: { id: site.id, name: site.name, mode: site.theme?.mode || "mof", isDefault: site.is_default }, theme: site.theme || {}, canEditCode: isTeam(user) });
});

export const PUT = handler(async (request) => {
  const { user, site } = await requireSite(request, "admin");
  if (site.theme?.mode !== "custom") throw new HttpError(400, "This site uses the Medical Office Force design. Change its menu and footer in Header & footer.");
  const b = await body(request);
  const str = (v, n) => String(v ?? "").slice(0, n);
  const t = { ...site.theme };
  t.css = str(b.css, 200000).replace(/<\/style/gi, "");
  t.fontsHref = /^https:\/\//.test(String(b.fontsHref || "")) ? str(b.fontsHref, 600) : "";
  t.favicon = /^(https:\/\/|\/)/.test(String(b.favicon || "")) ? str(b.favicon, 600) : "";
  t.headerHtml = cleanPageHtml(str(b.headerHtml, 60000));
  t.footerHtml = cleanPageHtml(str(b.footerHtml, 60000));
  if (b.about !== undefined) t.about = str(b.about, 1000);
  if (isTeam(user)) {
    t.headHtml = str(b.headHtml, 20000);
    t.bodyEndHtml = str(b.bodyEndHtml, 20000);
  }
  await query("UPDATE sites SET theme = $2, updated_at = now() WHERE id = $1", [site.id, JSON.stringify(t)]);
  clearSiteCache();
  return json({ ok: true });
});
