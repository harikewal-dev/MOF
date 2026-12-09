import { cookies } from "next/headers";
import { getUser, canUseSite } from "@/lib/auth";
import { getSiteById, PREVIEW_COOKIE } from "@/lib/site";

/**
 * Preview a site on this address before its domain points here: /api/admin/sites/preview?id=3 (id=0 ends the preview).
 * Only for signed-in users with access to that site; everyone else keeps seeing Medical Office Force.
 */
export async function GET(request) {
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id") || 0);
  const user = await getUser();
  const jar = await cookies();
  const back = new URL("/", url.origin);
  if (!user) return Response.redirect(new URL("/admin/login/", url.origin), 302);
  const site = id ? await getSiteById(id) : null;
  if (!site || site.is_default || !canUseSite(user, site.id)) {
    jar.delete(PREVIEW_COOKIE);
    return Response.redirect(back, 302);
  }
  jar.set(PREVIEW_COOKIE, String(site.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 8 });
  const path = url.searchParams.get("path");
  return Response.redirect(new URL(path && path.startsWith("/") && !path.startsWith("//") ? path : "/", url.origin), 302);
}
