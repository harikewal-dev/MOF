import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { getSetting, setSetting } from "@/lib/settings";
import { encrypt } from "@/lib/crypto";
import { getAIConfig, DEFAULT_MODEL } from "@/lib/claude";
import { blobEnabled } from "@/lib/blob";

const KEYS = ["tracking", "seo", "ai"];

export const GET = handler(async (request, { params }) => {
  await requireApiUser(request, "admin");
  const { key } = await params;
  if (!KEYS.includes(key)) throw new HttpError(404, "Unknown setting.");
  const value = await getSetting(key);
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
