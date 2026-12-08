import { normalizeAndValidate, safeProviderError, isValidRequestId } from "@/lib/demo/core.mjs";
import { submitToMonday, submitToJotform } from "@/lib/demo/providers.mjs";
import { one, query } from "@/lib/db";
import { json } from "@/lib/api";

export const maxDuration = 30;

/**
 * Demo enquiry from the site's two-step form. The lead is always saved to the dashboard first,
 * then forwarded to Monday CRM and Jotform when their keys are configured.
 */
export async function POST(request) {
  let lead;
  try {
    const raw = await request.json();
    lead = normalizeAndValidate(raw);
  } catch (e) {
    return json({ ok: false, message: e?.message || "Please check the form and try again." }, e?.statusCode || 400);
  }
  const requestId = request.headers.get("x-idempotency-key");
  const rid = requestId && isValidRequestId(requestId) ? requestId : null;
  if (rid) {
    const seen = await one("SELECT id FROM leads WHERE request_id = $1", [rid]);
    if (seen) return json({ ok: true, status: "COMPLETE", cached: true, message: "Your enquiry has already been received. An MOF specialist will contact you to confirm your requested meeting time." });
  }
  const saved = await one(
    `INSERT INTO leads (request_id, name, email, phone, practice, service, page, data)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
    [rid, lead.name, lead.email, lead.phone, lead.practice, lead.serviceLabel, lead.page || "", JSON.stringify(lead)]
  );

  const delivery = {};
  const tasks = [];
  if (process.env.MONDAY_API_TOKEN && process.env.MONDAY_BOARD_ID) {
    tasks.push(submitToMonday(lead).then((r) => (delivery.monday = { ok: true, id: r?.itemId || null })).catch((e) => (delivery.monday = { ok: false, error: safeProviderError(e) })));
  }
  if (process.env.JOTFORM_API_KEY && process.env.JOTFORM_FORM_ID) {
    tasks.push(submitToJotform(lead).then((r) => (delivery.jotform = { ok: true, id: r?.submissionId || null })).catch((e) => (delivery.jotform = { ok: false, error: safeProviderError(e) })));
  }
  await Promise.all(tasks);
  await query("UPDATE leads SET delivery = $1 WHERE id = $2", [JSON.stringify(delivery), saved.id]);

  return json({
    ok: true,
    status: "COMPLETE",
    message: "Your enquiry has been received. An MOF specialist will contact you to confirm your requested meeting time. This is a request, not a confirmed calendar reservation.",
  });
}
