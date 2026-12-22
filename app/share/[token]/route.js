import { cookies } from "next/headers";
import { PREVIEW_COOKIE, getSiteById } from "@/lib/site";
import { SHARE_COOKIE, validShare, countView } from "@/lib/share";

export const dynamic = "force-dynamic";

const page = (title, text, status = 200) => new Response(
  `<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font:16px/1.5 system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;color:#0f172a;background:#f8fafc"><div style="max-width:440px;padding:24px;text-align:center"><h1 style="font-size:22px">${title}</h1><p style="color:#475569">${text}</p></div>`,
  { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

/**
 * /share/<token>/ opens a draft website for anyone holding the link (no sign-in) until it expires or is turned off.
 * /share/exit/ ends the preview on this browser.
 */
export async function GET(request, { params }) {
  const { token } = await params;
  const jar = await cookies();
  const url = new URL(request.url);
  if (token === "exit") {
    jar.delete(SHARE_COOKIE); jar.delete(PREVIEW_COOKIE);
    return Response.redirect(new URL("/", url.origin), 302);
  }
  const link = await validShare(token);
  if (!link) return page("This preview link doesn't work any more", "It has expired or was turned off. Ask the person who sent it for a new link.", 404);
  const site = await getSiteById(link.site_id);
  if (!site || site.status === "archived") return page("This website isn't available", "Ask the person who sent the link.", 404);
  const maxAge = Math.max(60, Math.min(30 * 86400, Math.floor((new Date(link.expires_at) - Date.now()) / 1000)));
  const opts = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge };
  jar.set(SHARE_COOKIE, token, opts);
  jar.set(PREVIEW_COOKIE, String(site.id), opts);
  await countView(link.id);
  return Response.redirect(new URL("/", url.origin), 302);
}
