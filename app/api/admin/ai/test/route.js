import { requireTeam } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { callClaude } from "@/lib/claude";

export const POST = handler(async (request) => {
  await requireTeam(request, "admin");
  const b = await body(request).catch(() => ({}));
  const { text, model } = await callClaude({ system: "Reply in five words or fewer.", prompt: "Say that the connection works.", maxTokens: 30, apiKey: b.apiKey || undefined, model: b.model || undefined });
  return json({ ok: true, reply: text, model });
});
