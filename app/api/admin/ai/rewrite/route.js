import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { callClaude, extractTag, brandRules } from "@/lib/claude";

export const maxDuration = 300;

/** Revises a blog post body (Markdown or HTML) following an editor's instruction. */
export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const b = await body(request);
  const instruction = String(b.instruction || "").trim();
  if (!instruction) throw new HttpError(400, "Tell Claude what to change.");
  const format = b.format === "html" ? "HTML" : "Markdown";
  const prompt = `Revise this blog post ${format} as requested. Keep everything else unchanged.
Request: ${instruction}
Title: ${b.title || ""}
<content>
${String(b.content || "")}
</content>
Reply with <summary>what you changed and what to verify</summary><output>the complete revised ${format}</output>`;
  const { text } = await callClaude({ system: brandRules(site), prompt, maxTokens: 16000 });
  const output = extractTag(text, "output");
  if (!output) throw new HttpError(502, "Claude did not return the revised text. Try again.");
  return json({ content: output, summary: extractTag(text, "summary") });
});
