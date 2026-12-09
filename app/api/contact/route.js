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
  // Imported sites keep their own field names (Elementor "form_fields[name]", Contact Form 7 "your-email", …).
  const SYSTEM = /^(_wp|_wpcf7|post_id|form_id|referer_title|queried_id|action|g-recaptcha|consent|company_website|website)/i;
  const flat = {};
  for (const [k, val] of Object.entries(f)) flat[k.replace(/^form_fields\[(.*)\]$/, "$1")] = val;
  const pick = (re, skip) => { const k = Object.keys(flat).find((x) => re.test(x) && !(skip && skip.test(x)) && String(flat[x]).trim()); return k ? { k, v: String(flat[k]) } : { k: "", v: "" }; };
  const clean = (x, n) => String(x ?? "").replace(/<[^>]*>/g, "").trim().slice(0, n);
  if (clean(flat.company_website, 10)) return back("/thank-you/");
  const pName = pick(/^(name|your-name|full[-_ ]?name|first[-_ ]?name|fname)$|name/i, /user|company|practice/i);
  const pLast = pick(/last[-_ ]?name|lname/i);
  const pEmail = pick(/e-?mail/i), pPhone = pick(/phone|tel|mobile/i), pMsg = pick(/^(message|your-message|comments?|enquiry|inquiry|msg)$/i);
  const used = new Set([pName.k, pLast.k, pEmail.k, pPhone.k, pMsg.k]);
  const others = Object.entries(flat).filter(([k, x]) => !used.has(k) && !SYSTEM.test(k) && String(x).trim()).map(([k, x]) => `${k.replace(/[_-]+/g, " ")}: ${clean(x, 500)}`);
  const name = clean([pName.v, pLast.k !== pName.k ? pLast.v : ""].filter(Boolean).join(" "), 120);
  const email = clean(pEmail.v, 254).toLowerCase(), phone = clean(pPhone.v, 40);
  const message = clean([pMsg.v, ...others].filter(Boolean).join("\n"), 3000);
  const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  const from = (() => { try { const p = new URL(request.headers.get("referer") || "").pathname; return p.startsWith("/") && !p.startsWith("//") ? p : "/contact/"; } catch { return "/contact/"; } })();
  if (name.length < 2 || (!okEmail && phone.replace(/\D/g, "").length < 10)) return back(`${from}?error=1#form`);

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  const ipHash = createHash("sha256").update(ip + (process.env.SESSION_SECRET || "")).digest("hex").slice(0, 32);
  const recent = await one("SELECT count(*)::int AS n FROM leads WHERE site_id = $1 AND data->>'ipHash' = $2 AND created_at > now() - interval '10 minutes'", [site.id, ipHash]);
  if ((recent?.n || 0) >= LIMIT) return back(`${from}?error=2#form`);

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
