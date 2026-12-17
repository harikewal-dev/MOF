import { normalizeAndValidate, safeProviderError, isValidRequestId } from "@/lib/demo/core.mjs";
import { submitToJotform } from "@/lib/demo/providers.mjs";
import { after } from "next/server";
import { getMondayConfig, sendLeadToMonday, keepInGroup } from "@/lib/monday";
import { one, query } from "@/lib/db";
import { currentSiteId } from "@/lib/site";
import { json } from "@/lib/api";
import { withCors, preflight } from "@/lib/embed-cors";

export const maxDuration = 60;

/**
 * Demo enquiry from the site's two-step form. The lead is always saved to the dashboard first,
 * then forwarded to Monday CRM and Jotform when their keys are configured.
 */
export function OPTIONS(request) {
  return preflight(request);
}

export async function POST(request) {
  return withCors(request, await handlePost(request));
}

async function handlePost(request) {
  let lead;
  try {
    const raw = await request.json();
    lead = normalizeAndValidate(raw);
  } catch (e) {
    return json({ ok: false, message: e?.message || "Please check the form and try again." }, e?.statusCode || 400);
  }
  const siteId = await currentSiteId();
  const requestId = request.headers.get("x-idempotency-key");
  const rid = requestId && isValidRequestId(requestId) ? requestId : null;
  if (rid) {
    const seen = await one("SELECT id FROM leads WHERE site_id = $2 AND request_id = $1", [rid, siteId]);
    if (seen) return json({ ok: true, status: "COMPLETE", cached: true, message: "Your enquiry has already been received. An MOF specialist will contact you to confirm your requested meeting time." });
  }
  const saved = await one(
    `INSERT INTO leads (request_id, name, email, phone, practice, service, page, data, site_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
    [rid, lead.name, lead.email, lead.phone, lead.practice, lead.serviceLabel, lead.page || "", JSON.stringify(lead), siteId]
  );

  const delivery = {};
  const tasks = [];
  const monday = await getMondayConfig(siteId).catch(() => ({ enabled: false }));
  if (monday.enabled) {
    tasks.push(sendLeadToMonday(lead, monday).then((r) => (delivery.monday = { ok: true, id: r.itemId, url: r.url })).catch((e) => (delivery.monday = { ok: false, error: String(e.message || e).slice(0, 300) })));
  }
  if (siteId === 1 && process.env.JOTFORM_API_KEY && process.env.JOTFORM_FORM_ID) {
    tasks.push(submitToJotform(lead).then((r) => (delivery.jotform = { ok: true, id: r?.submissionId || null })).catch((e) => (delivery.jotform = { ok: false, error: safeProviderError(e) })));
  }
  await Promise.all(tasks);
  await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify(delivery), saved.id]);
  if (delivery.monday?.ok) after(() => keepInGroup(delivery.monday.id, monday));

  return json({
    ok: true,
    status: "COMPLETE",
    message: "Your enquiry has been received. An MOF specialist will contact you to confirm your requested meeting time. This is a request, not a confirmed calendar reservation.",
  });
}
