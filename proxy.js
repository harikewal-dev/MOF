import { NextResponse } from "next/server";
import { snapshotSites } from "./lib/snapshot-hosts";

/**
 * 1. Page addresses always end with "/" (as on WordPress): /about-us → 301 → /about-us/.
 * 2. Imported websites (kept exactly as they were) are served as their own complete pages by /api/snapshot,
 *    on their own domain, or as a preview for signed-in team members on the dashboard address.
 * API calls, Next.js assets and files with an extension (robots.txt, sitemap.xml, images) are left alone.
 */
export async function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/") || pathname.startsWith("/admin") || /\.[a-z0-9]{2,5}$/i.test(pathname)) {
    return NextResponse.next();
  }
  const rawHost = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").toLowerCase().split(",")[0].trim().replace(/:\d+$/, "");
  const snap = process.env.DATABASE_URL ? await snapshotSites() : null;
  // A client site's other addresses (bare domain ↔ www) go to its main address, keeping the path.
  const entry = snap?.exact.get(rawHost);
  if (entry?.primary && entry.primary !== rawHost) {
    const to = new URL(request.url);
    return NextResponse.redirect(`https://${entry.primary}${pathname.endsWith("/") || /\.[a-z0-9]{2,5}$/i.test(pathname) ? pathname : pathname + "/"}${to.search}`, 308);
  }
  if (!pathname.endsWith("/")) {
    const url = new URL(request.url);
    return NextResponse.redirect(new URL(pathname + "/" + url.search, url.origin), 301);
  }
  if (snap) {
    if (snap.ids.size) {
      const host = rawHost.replace(/^www\./, "");
      let siteId = snap.hosts.get(host);
      if (!siteId) {
        const pid = Number(request.cookies.get("mof_preview_site")?.value || 0);
        if (pid && snap.ids.has(pid)) siteId = pid;
      }
      if (siteId) {
        // The page handler re-checks the domain (or the signed-in preview) itself; these headers only say what was asked for.
        const h = new Headers(request.headers);
        h.set("x-mof-snapshot-site", String(siteId));
        h.set("x-mof-snapshot-path", pathname);
        return NextResponse.rewrite(new URL("/api/snapshot", request.url), { request: { headers: h } });
      }
    }
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]{2,5}$).*)"],
};
