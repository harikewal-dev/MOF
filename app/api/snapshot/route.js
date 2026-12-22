import { validShare, SHARE_COOKIE } from "@/lib/share";
import { headers, cookies } from "next/headers";
import { one, query } from "@/lib/db";
import { getUser, canUseSite } from "@/lib/auth";
import { normalizeHost } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * Serves a page of an imported website exactly as it was (complete HTML document), on that site's own domain.
 * Reached through proxy.js. As a dashboard preview (on the dashboard's address) scripts are switched off and the
 * page runs in a sandbox, so the imported site's code can never act on the dashboard.
 */
const PREVIEW_CSP = "sandbox allow-forms allow-popups allow-popups-to-escape-sandbox; script-src 'none'; object-src 'none'; base-uri 'none'";
const PREVIEW_STYLE = `<style id="mof-preview">.elementor-invisible,.wow{visibility:visible!important;opacity:1!important}.wpr-grid,.wpr-grid-item,.wpr-grid-item-inner,.eael-post-grid,[data-aos]{opacity:1!important;transform:none!important}[data-mof-hide-preview]{display:none!important}.wpr-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px;height:auto!important}.wpr-grid-item{position:static!important;width:auto!important;left:auto!important;top:auto!important}</style>`;
const previewBar = (name, shared) => `<div style="position:sticky;top:0;z-index:2147483647;background:#111827;color:#fff;font:14px/1.4 system-ui,sans-serif;padding:8px 16px;text-align:center">Preview of <b>${name.replace(/[<>&]/g, "")}</b> ${shared ? `(not live yet; shared with you privately). <a style="color:#93c5fd" href="/share/exit/" target="_top">Close preview</a>` : `(scripts are off in preview). <a style="color:#93c5fd" href="/api/admin/sites/preview?id=0" target="_top">Back to the dashboard site</a>`}</div>`;

function html(body, status = 200, extra = {}) {
  return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": extra.noindex ? "noindex" : "all", ...(extra.headers || {}) } });
}

export async function GET(request) {
  const h0 = await headers();
  const siteId = Number(h0.get("x-mof-snapshot-site") || 0);
  const path = h0.get("x-mof-snapshot-path") || "/";
  const site = await one("SELECT id, name, domains, status, theme FROM sites WHERE id = $1", [siteId]);
  if (!site || site.theme?.mode !== "snapshot" || site.status === "archived") return html("Not found", 404);

  const h = await headers();
  const host = normalizeHost(h.get("x-forwarded-host") || h.get("host"));
  const onOwnDomain = (site.domains || []).some((d) => normalizeHost(d) === host);
  let preview = false;
  let sharedView = false;
  if (!onOwnDomain) {
    // Only a signed-in user with access may preview; everyone else gets nothing.
    const jar = await cookies();
    const user = await getUser();
    const asked = Number(jar.get("mof_preview_site")?.value || 0) === site.id;
    const shared = asked && !(user && canUseSite(user, site.id)) && (await validShare(jar.get(SHARE_COOKIE)?.value, site.id));
    if (!asked || (!(user && canUseSite(user, site.id)) && !shared)) return html("Not found", 404);
    preview = true;
    sharedView = !!shared;
  }
  const live = onOwnDomain && site.status === "live";

  const slug = path.replace(/^\/+|\/+$/g, "") || "home";
  let page = await one("SELECT html, status, noindex FROM pages WHERE site_id = $1 AND slug = $2", [site.id, slug]);
  if (page && page.status !== "published" && !preview) page = null;
  if (!page) {
    // Exact redirects first; then WordPress archive folders (/category/…, /tag/…, /author/…) as a whole.
    const top = "/" + slug.split("/")[0];
    const r = await one("SELECT id, destination, code FROM redirects WHERE site_id = $1 AND (source = $2 OR source = $3 OR (source = $4 AND $4 IN ('/category','/tag','/author'))) ORDER BY length(source) DESC LIMIT 1", [site.id, "/" + slug, "/" + slug + "/", top]);
    if (r) {
      query("UPDATE redirects SET hits = hits + 1 WHERE id = $1", [r.id]).catch(() => {});
      return new Response(null, { status: r.code === 302 ? 302 : 301, headers: { Location: r.destination } });
    }
    const nf = await one("SELECT html FROM pages WHERE site_id = $1 AND slug = '404'", [site.id]);
    return finish(nf?.html || `<!doctype html><title>Page not found</title><h1>Page not found</h1><p><a href="/">Home</a></p>`, 404, true);
  }
  return finish(page.html, 200, page.noindex || !live);

  function finish(doc, status, noindex) {
    let out = String(doc);
    if (preview) {
      // The sandboxed preview has no origin, so the browser sends it no cookies: its files are asked for by site number instead.
      out = out.replace(/(^|["'(\s,=])\/(wp-content|wp-includes)\//g, `$1/api/site-asset/${site.id}/$2/`);
      out = out.replace(/<head([^>]*)>/i, `<head$1>${PREVIEW_STYLE}`).replace(/<body([^>]*)>/i, `<body$1>${previewBar(site.name, sharedView)}`);
      return html(out, status, { noindex: true, headers: { "content-security-policy": PREVIEW_CSP, "cache-control": "private, no-store" } });
    }
    if (noindex && !/name=["']robots["']/i.test(out)) out = out.replace(/<head([^>]*)>/i, `<head$1><meta name="robots" content="noindex, nofollow">`);
    return html(out, status, { noindex, headers: { "cache-control": live ? "public, max-age=0, s-maxage=300, stale-while-revalidate=86400" : "private, no-store" } });
  }
}
