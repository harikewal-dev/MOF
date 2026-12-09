import { requireApiUser, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { callClaude, extractJson, BRAND_RULES } from "@/lib/claude";
import { one } from "@/lib/db";
import { normalizePost } from "@/lib/posts";

export const maxDuration = 300;

export const POST = handler(async (request) => {
  const user = await requireApiUser(request, "editor");
  const b = await body(request);
  const topic = String(b.topic || "").trim();
  if (topic.length < 5) throw new HttpError(400, "Describe the topic in a sentence.");
  const words = Math.min(3000, Math.max(500, Number(b.words) || 1400));
  const prompt = `Write a complete blog post for the Medical Office Force website.

Topic: ${topic}
Target keywords: ${b.keywords || "(choose sensible ones)"}
Audience: ${b.audience || "owners and managers of independent US medical practices"}
Outline or notes from the editor: ${b.outline || "(none, plan your own structure)"}
Length: about ${words} words.

Return ONLY a JSON object with these keys:
{"title": "...", "slug": "lowercase-hyphenated", "meta_title": "max 60 characters", "meta_description": "120 to 155 characters",
 "excerpt": "one or two sentences", "categories": ["one of: RCM, RPM, CCM, RTM, AI, CMS, Practice Management"], "tags": ["3 to 6 tags"],
 "body_markdown": "the full article in Markdown"}

Body rules: start with a 2-3 sentence answer to the reader's main question; use ## and ### headings; short paragraphs; bullet lists where useful;
a short FAQ section with 3 questions (### per question); end with a one-paragraph call to action to book a free consultation at /request-a-demo/.
Do not include the title as a heading in body_markdown.`;
  const { text, model } = await callClaude({ system: BRAND_RULES, prompt, maxTokens: 12000 });
  const out = extractJson(text);
  if (!out.body_markdown) throw new HttpError(502, "Claude returned no article body. Try again.");
  const p = normalizePost({ ...out, body_format: "markdown", author_name: b.author_name || user.name || "Medical Office Force" });
  let slug = p.slug || "ai-draft", n = 2;
  const base = slug;
  while (await one("SELECT 1 FROM posts WHERE slug = $1", [slug])) slug = `${base}-${n++}`;
  const row = await one(
    `INSERT INTO posts (slug, title, excerpt, body_format, body_markdown, body_html, author_name, categories, tags, meta_title, meta_description, status, source, created_by)
     VALUES ($1,$2,$3,'markdown',$4,$5,$6,$7,$8,$9,$10,'draft','ai',$11) RETURNING id`,
    [slug, p.title, p.excerpt, p.body_markdown, p.body_html, p.author_name, p.categories, p.tags, p.meta_title, p.meta_description, user.email]
  );
  return json({ id: row.id, model });
});
