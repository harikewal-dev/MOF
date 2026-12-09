import { createHash } from "node:crypto";
import { after } from "next/server";
import { one, query } from "@/lib/db";
import { currentSiteId } from "@/lib/site";
import { json } from "@/lib/api";
import { getMondayConfig, sendLeadToMonday, keepInGroup } from "@/lib/monday";

export const maxDuration = 60;

/**
 * Lead from the "Talk to Daisy" voice widget: the visitor's name and phone, saved before the call starts.
 * Same rules as the WordPress plugin: honeypot, 5 tries per 10 minutes per visitor, US numbers only.
 * The lead is listed in the dashboard (Leads) and sent to monday.com like a demo request.
 */
const NAME = /^\p{L}[\p{L}\p{M}'’ .-]*$/u;
const LIMIT = 5;
const WINDOW_MIN = 10;

function cleanName(raw) {
  const name = String(raw ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  return name.length >= 2 && name.length <= 100 && NAME.test(name) ? name : null;
}

function cleanPhone(raw) {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length === 11 && d[0] === "1") d = d.slice(1);
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(d) ? d : null;
}

const pretty = (d) => `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;

export async function POST(request) {
  let b;
  try {
    b = await request.json();
  } catch {
    return json({ message: "Please enter your name." }, 400);
  }
  // Honeypot: people never see this field. Report success and keep nothing.
  if (String(b?.company_website || "").trim()) return json({ ok: true }, 200);

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || "";
  const ipHash = createHash("sha256").update(ip + (process.env.SESSION_SECRET || "")).digest("hex").slice(0, 32);
  const siteId = await currentSiteId();
  const recent = await one(
    `SELECT count(*)::int AS n FROM leads WHERE site_id = $3 AND data->>'source' = 'daisy' AND data->>'ipHash' = $1 AND created_at > now() - ($2 || ' minutes')::interval`,
    [ipHash, String(WINDOW_MIN), siteId]
  );
  if ((recent?.n || 0) >= LIMIT) return json({ message: "Too many attempts. Please wait a few minutes and try again." }, 429);

  const name = cleanName(b?.name);
  if (!name) return json({ message: "Please enter your name." }, 400);
  const digits = cleanPhone(b?.phone);
  if (!digits) return json({ message: "Please enter a 10-digit US phone number." }, 400);
  let page = "";
  try {
    const u = new URL(String(b?.page || "").slice(0, 500));
    if (u.protocol === "https:" || u.protocol === "http:") page = u.origin + u.pathname;
  } catch {}

  const service = "Talk to Daisy (AI voice call)";
  // Stored whole, so "Send to monday.com" in the dashboard can resend it.
  const lead = {
    name,
    phone: `+1${digits}`,
    email: "",
    serviceLabel: service,
    page,
    notes: "Entered their details to start a voice call with Daisy on the website.",
    bottlenecks: [],
    detailsText: [
      `Contact: ${name}`,
      `Phone: ${pretty(digits)}`,
      "Lead type: Talk to Daisy voice widget (no email collected)",
      `Page: ${page || "unknown"}`,
      "They entered their details to start a voice call with Daisy on the website.",
      "Contact consent: Yes (may be contacted at this number about our services)",
    ].join("\n"),
  };
  const data = { ...lead, source: "daisy", ipHash, consent: "Agreed to be contacted at this number; Daisy calls may be recorded." };
  const saved = await one(
    "INSERT INTO leads (name, phone, service, page, data, site_id) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    [name, lead.phone, service, page, JSON.stringify(data), siteId]
  );

  // Forward to monday.com after answering, so the visitor can start the call right away.
  after(async () => {
    const monday = await getMondayConfig(siteId).catch(() => ({ enabled: false }));
    if (!monday.enabled) return;
    let delivery;
    try {
      const r = await sendLeadToMonday(lead, monday);
      delivery = { monday: { ok: true, id: r.itemId, url: r.url } };
      await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify(delivery), saved.id]);
      await keepInGroup(r.itemId, monday);
    } catch (e) {
      delivery = { monday: { ok: false, error: String(e.message || e).slice(0, 300) } };
      await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify(delivery), saved.id]);
    }
  });

  return json({ ok: true }, 201);
}
