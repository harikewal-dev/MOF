import { getSetting } from "./settings";
import { decrypt } from "./crypto";
import { HttpError } from "./auth";

export const DEFAULT_MODEL = "claude-sonnet-5-5";

export async function getAIConfig() {
  const ai = await getSetting("ai");
  const apiKey = decrypt(ai.apiKeyEnc) || process.env.ANTHROPIC_API_KEY || "";
  const model = ai.model || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL;
  return { apiKey, model, connected: !!apiKey, keySource: ai.apiKeyEnc ? "dashboard" : process.env.ANTHROPIC_API_KEY ? "environment" : "none" };
}

export async function callClaude({ system, prompt, maxTokens = 8000, apiKey: keyOverride, model: modelOverride }) {
  const cfg = await getAIConfig();
  const apiKey = keyOverride || cfg.apiKey;
  const model = modelOverride || cfg.model;
  if (!apiKey) throw new HttpError(400, "Claude is not connected. Add an Anthropic API key in Settings \u2192 Claude AI.");
  const res = await fetch((process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com").replace(/\/$/, "") + "/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: prompt }] }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Claude API error (${res.status}).`;
    throw new HttpError(res.status === 401 ? 400 : 502, msg);
  }
  const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
  return { text, model: data.model, stopReason: data.stop_reason, usage: data.usage };
}

export function extractTag(text, tag) {
  const m = String(text).match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].trim() : "";
}

export function extractJson(text) {
  const t = String(text);
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start < 0 || end <= start) throw new HttpError(502, "Claude did not return the expected format. Try again.");
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    throw new HttpError(502, "Claude's reply could not be read. Try again or shorten the brief.");
  }
}

export const BRAND_RULES = `You write for Medical Office Force (MOF), a physician-led healthcare business services company in Athens, Georgia, serving independent US medical practices: AI revenue cycle management, AI receptionist, chronic care management and remote monitoring, telehealth, credentialing, virtual staffing, healthcare IT and digital marketing.
Rules:
- Plain, specific, professional English for practice owners and managers. Short sentences.
- Never invent statistics, client names, quotes, certifications, prices or results. If a number is needed and not supplied, describe it qualitatively or leave a clearly marked placeholder like [VERIFY: figure].
- No guarantees of outcomes, no diagnosis or medical advice, no claims that could breach FTC, HIPAA or state advertising rules.
- Billing codes and CMS rules: state them only when you are confident; otherwise mark them [VERIFY].`;

/** Writing rules for one site: MOF's own, or general rules naming the client's business. */
export function brandRules(site) {
  if (!site || site.is_default) return BRAND_RULES;
  const about = site.theme?.about ? `About ${site.name}: ${site.theme.about}\n` : "";
  return `You write for ${site.name}'s website.
${about}Rules:
- Plain, specific, professional English for this business's visitors. Short sentences.
- Never invent statistics, names, quotes, certifications, prices or results. If a number is needed and not supplied, leave a clearly marked placeholder like [VERIFY: figure].
- No guarantees of outcomes, no diagnosis or medical advice, and nothing that could breach FTC, HIPAA or state advertising rules.`;
}
