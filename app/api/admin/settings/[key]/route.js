import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/settings";
import { encrypt } from "@/lib/crypto";
import { getAIConfig, DEFAULT_MODEL } from "@/lib/claude";
import { blobEnabled } from "@/lib/blob";
import { getMondayConfig } from "@/lib/monday";

const KEYS = ["tracking", "seo", "ai", "monday", "daisy", "guide"];

export const GET = handler(async (request, { params }) => {
  await requireApiUser(request, "admin");
  const { key } = await params;
  if (!KEYS.includes(key)) throw new HttpError(404, "Unknown setting.");
  const value = await getSetting(key);
  if (key === "monday") {
    const m = await getMondayConfig();
    return json({ value: { boardId: value.boardId || process.env.MONDAY_BOARD_ID || "", groupId: value.groupId || "", statusLabel: value.statusLabel || "New", connected: m.enabled, tokenSource: m.source } });
  }
  if (key === "ai") {
    const cfg = await getAIConfig();
    return json({ value: { model: value.model || "", connected: cfg.connected, keySource: cfg.keySource, defaultModel: DEFAULT_MODEL }, env: { blob: blobEnabled(), indexable: process.env.SITE_INDEXABLE === "true", siteUrl: process.env.SITE_URL || "" } });
  }
  return json({ value, env: { blob: blobEnabled(), indexable: process.env.SITE_INDEXABLE === "true", siteUrl: process.env.SITE_URL || "" } });
});

export const PUT = handler(async (request, { params }) => {
  await requireApiUser(request, "admin");
  const { key } = await params;
  if (!KEYS.includes(key)) throw new HttpError(404, "Unknown setting.");
  const b = await body(request);
  const cur = await getSetting(key);
  if (key === "monday") {
    const next = { ...cur, boardId: String(b.boardId || "").replace(/\D/g, ""), groupId: String(b.groupId || "").replace(/[^A-Za-z0-9_]/g, ""), statusLabel: String(b.statusLabel || "New").slice(0, 40) };
    if (b.disconnect) next.tokenEnc = "";
    else if (b.token) next.tokenEnc = encrypt(String(b.token).trim());
    if (next.boardId && !/^\d+$/.test(next.boardId)) throw new HttpError(400, "The board ID is the number in the board's address.");
    await setSetting("monday", next);
    return json({ ok: true });
  }
  if (key === "guide") {
    const okUrl = (u) => /^(\/|https:\/\/|#talk-to-daisy$)/.test(u);
    const options = (Array.isArray(b.options) ? b.options : [])
      .map((o) => ({ label: String(o?.label || "").trim().slice(0, 80), url: String(o?.url || "").trim().slice(0, 300) }))
      .filter((o) => o.label && o.url);
    const bad = options.find((o) => !okUrl(o.url));
    if (bad) throw new HttpError(400, `"${bad.label}": the link must start with / (a page on this site), https:// or be #talk-to-daisy.`);
    if (options.length > 8) throw new HttpError(400, "Keep it to 8 choices or fewer.");
    await setSetting("guide", {
      enabled: !!b.enabled,
      greeting: String(b.greeting || "").slice(0, 120),
      subtitle: String(b.subtitle || "").slice(0, 200),
      skipLabel: String(b.skipLabel || "").slice(0, 60),
      delaySeconds: Math.min(60, Math.max(0, Number(b.delaySeconds) || 0)),
      hideOn: String(b.hideOn || "").slice(0, 1000),
      options,
    });
    return json({ ok: true });
  }
  if (key === "daisy") {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const publicKey = String(b.publicKey || "").trim().toLowerCase();
    const assistantId = String(b.assistantId || "").trim().toLowerCase();
    if (!UUID.test(publicKey)) throw new HttpError(400, "The Vapi public key must look like 1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d5e6f.");
    if (!UUID.test(assistantId)) throw new HttpError(400, "The Daisy assistant ID must look like 1a2b3c4d-1a2b-1a2b-1a2b-1a2b3c4d5e6f.");
    await setSetting("daisy", { ...cur, enabled: !!b.enabled, publicKey, assistantId, supportPhone: String(b.supportPhone || "").slice(0, 30) });
    return json({ ok: true });
  }
  if (key === "ai") {
    const next = { ...cur, model: String(b.model || "").trim().slice(0, 80) };
    if (b.disconnect) next.apiKeyEnc = "";
    else if (b.apiKey) {
      if (!/^sk-ant-/.test(String(b.apiKey).trim())) throw new HttpError(400, "That does not look like an Anthropic API key (it should start with sk-ant-).");
      next.apiKeyEnc = encrypt(String(b.apiKey).trim());
    }
    await setSetting("ai", next);
    return json({ ok: true });
  }
  const clean = {};
  for (const k of Object.keys(cur)) if (b[k] !== undefined) clean[k] = typeof cur[k] === "boolean" ? !!b[k] : String(b[k]).slice(0, 20000);
  await setSetting(key, { ...cur, ...clean });
  return json({ ok: true });
});
