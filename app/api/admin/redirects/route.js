import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, query } from "@/lib/db";

export function cleanPath(p) {
  let s = String(p || "").trim();
  try { if (/^https?:\/\//.test(s)) s = new URL(s).pathname + new URL(s).search; } catch {}
  if (!s.startsWith("/")) s = "/" + s;
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
}

export const GET = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  return json({ redirects: await many("SELECT * FROM redirects WHERE site_id = $1 ORDER BY source", [site.id]) });
});

export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "publisher");
  const b = await body(request);
  const rows = Array.isArray(b.bulk) ? b.bulk : [b];
  let n = 0;
  for (const r of rows) {
    const source = cleanPath(r.source);
    const dest = String(r.destination || "").trim();
    if (source === "/" || !dest) continue;
    if (/^javascript:/i.test(dest)) throw new HttpError(400, "Invalid destination.");
    await query(
      `INSERT INTO redirects (source, destination, code, site_id) VALUES ($1,$2,$3,$4) ON CONFLICT (site_id, source) DO UPDATE SET destination = EXCLUDED.destination, code = EXCLUDED.code`,
      [source, dest.startsWith("http") ? dest : cleanPath(dest.split("?")[0]) + (dest.includes("?") ? "?" + dest.split("?")[1] : ""), Number(r.code) === 302 ? 302 : 301, site.id]
    );
    n++;
  }
  return json({ ok: true, saved: n });
});
