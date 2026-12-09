import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { after } from "next/server";
import { getMondayConfig, describeMapping, sendLeadToMonday, moveItemsToGroup, keepInGroup, TEST_LEAD } from "@/lib/monday";
import { many } from "@/lib/db";

export const maxDuration = 60;

/** action: "check" (show board + column matching), "test" (create a test lead), "resend" (send a saved lead again) */
export const POST = handler(async (request) => {
  const b = await body(request);
  const { site } = await requireSite(request, b.action === "resend" ? "editor" : "admin");
  const cfg = await getMondayConfig(site.id);
  const token = (b.token || "").trim() || cfg.token;
  const boardId = String(b.boardId || cfg.boardId || "").replace(/\D/g, "");
  if (b.action === "resend") {
    if (!cfg.enabled) throw new HttpError(400, "Connect monday.com in Settings first.");
    const lead = await one("SELECT id, data, delivery FROM leads WHERE id = $1 AND site_id = $2", [b.id, site.id]);
    if (!lead) throw new HttpError(404, "Lead not found.");
    const r = await sendLeadToMonday(lead.data, cfg);
    const delivery = { ...(lead.delivery || {}), monday: { ok: true, id: r.itemId, url: r.url } };
    await query("UPDATE leads SET delivery = $2 WHERE id = $1", [lead.id, JSON.stringify(delivery)]);
    after(() => keepInGroup(r.itemId, cfg));
    return json({ ok: true, ...r });
  }
  if (b.action === "move-all") {
    if (!cfg.enabled) throw new HttpError(400, "Connect monday.com in Settings first.");
    const rows = await many("SELECT delivery->'monday'->>'id' AS id FROM leads WHERE site_id = $1 AND delivery->'monday'->>'ok' = 'true'", [site.id]);
    return json({ ok: true, ...(await moveItemsToGroup(rows.map((r) => r.id).filter(Boolean), cfg)) });
  }
  if (!token) throw new HttpError(400, "Paste your monday.com API token.");
  if (!/^\d+$/.test(boardId)) throw new HttpError(400, "Enter the board ID (the number in the board's web address).");
  if (b.action === "test") {
    const tcfg = { token, boardId, groupId: b.groupId ?? cfg.groupId, statusLabel: cfg.statusLabel || "New", enabled: true };
    const r = await sendLeadToMonday(TEST_LEAD, tcfg);
    after(() => keepInGroup(r.itemId, tcfg));
    return json({ ok: true, ...r });
  }
  return json({ ok: true, ...(await describeMapping(token, boardId, b.groupId ?? cfg.groupId)) });
});
