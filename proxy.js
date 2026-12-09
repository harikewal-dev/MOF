import { NextResponse } from "next/server";

/**
 * Page addresses always end with "/" (as on the WordPress site): /about-us → 301 → /about-us/.
 * API calls, Next.js assets and files with an extension (robots.txt, sitemap.xml, images) are left alone.
 */
export function proxy(request) {
  const { pathname } = request.nextUrl;
  if (pathname.endsWith("/") || pathname.startsWith("/api/") || pathname.startsWith("/_next/") || /\.[a-z0-9]{2,5}$/i.test(pathname)) {
    return NextResponse.next();
  }
  const url = new URL(request.url);
  return NextResponse.redirect(new URL(pathname + "/" + url.search, url.origin), 301);
}

export const config = {
  matcher: ["/((?!api/|_next/|.*\\.[a-zA-Z0-9]{2,5}$).*)"],
};
