import { createHash } from "node:crypto";
import { after } from "next/server";
import { one, query } from "@/lib/db";
import { currentSite, siteBaseUrl } from "@/lib/site";
import { getMondayConfig, sendLeadToMonday, keepInGroup } from "@/lib/monday";

/**
 * Contact form for any site (no JavaScript needed): <form method="post" action="/api/contact">.
 * Saves a lead for the site the form is on, sends it to that site's monday.com board, then shows /thank-you/.
 * Fields: name, email, phone, message, consent; company_website is a hidden spam trap.
 */
const LIMIT = 5;

export async function POST(request) {
  const site = await currentSite();
  // Relative redirect, so the visitor stays on the site's own domain.
  const back = (q) => new Response(null, { status: 303, headers: { Location: q } });
  const ct = request.headers.get("content-type") || "";
  let f = {};
  try {
    if (ct.includes("application/json")) f = await request.json();
    else Object.assign(f, Object.fromEntries((await request.formData()).entries()));
  } catch {
    return back("/contact/?error=1#form");
  }
  const v = (k, n = 300) => String(f[k] ?? "").replace(/<[^>]*>/g, "").trim().slice(0, n);
  if (v("company_website")) return back("/thank-you/");
  const name = v("name", 120), email = v("email", 254).toLowerCase(), phone = v("phone", 40), message = v("message", 3000);
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  if (name.length < 2 || (!okEmail && phone.replace(/\D/g, "").length < 10)) return back("/contact/?error=1#form");

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ipHash = createHash("sha256").update(ip + (process.env.SESSION_SECRET || "")).digest("hex").slice(0, 32);
  const recent = await one("SELECT count(*)::int AS n FROM leads WHERE site_id = $1 AND data->>'ipHash' = $2 AND created_at > now() - interval '10 minutes'", [site.id, ipHash]);
  if ((recent?.n || 0) >= LIMIT) return back("/contact/?error=2#form");

  const page = (() => { try { return new URL(request.headers.get("referer") || "").pathname; } catch { return ""; } })();
  const lead = {
    name, email: okEmail ? email : "", phone, page, baseUrl: siteBaseUrl(site), serviceLabel: "Website contact form", notes: message, bottlenecks: [],
    detailsText: [`Contact: ${name}`, okEmail ? `Email: ${email}` : "", phone ? `Phone: ${phone}` : "", `Website: ${site.name}`, `Page: ${page || "/"}`, "", message].filter((x) => x !== "").join("\n"),
  };
  const saved = await one(
    "INSERT INTO leads (site_id, name, email, phone, service, page, data) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id",
    [site.id, name, lead.email, phone, "Website contact form", page, JSON.stringify({ ...lead, source: "contact", ipHash, consent: f.consent ? "yes" : "" })]
  );
  after(async () => {
    const m = await getMondayConfig(site.id).catch(() => ({ enabled: false }));
    if (!m.enabled) return;
    try {
      const r = await sendLeadToMonday(lead, m);
      await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify({ monday: { ok: true, id: r.itemId, url: r.url } }), saved.id]);
      await keepInGroup(r.itemId, m);
    } catch (e) {
      await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify({ monday: { ok: false, error: String(e.message).slice(0, 300) } }), saved.id]);
    }
  });
  return back("/thank-you/");
}
