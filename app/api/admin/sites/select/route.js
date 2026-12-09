import { requireApiUser, canUseSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSiteById, ADMIN_SITE_COOKIE } from "@/lib/site";
import { cookies } from "next/headers";

/** Switches the dashboard to another site. */
export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "editor");
  const { id } = await body(request);
  const site = await getSiteById(id);
  if (!site || site.status === "archived" || !canUseSite(user, site.id)) throw new HttpError(403, "You don't have access to that site.");
  const jar = await cookies();
  jar.set(ADMIN_SITE_COOKIE, String(site.id), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 90 });
  return json({ ok: true });
});
