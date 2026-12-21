import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { callClaude, extractTag, BRAND_RULES, brandRules } from "@/lib/claude";
import { cleanPageHtml, slugify } from "@/lib/text";
import { many } from "@/lib/db";

export const maxDuration = 300;

/**
 * Drafts a new page from a plain description, in the site's own design. Nothing is saved here:
 * the dashboard shows the draft, and saving creates a hidden draft page.
 */
export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "publisher");
  const b = await body(request);
  const brief = String(b.description || "").trim().slice(0, 8000);
  if (brief.length < 15) throw new HttpError(400, "Describe the page in a sentence or two: who it is for, what it should cover and what visitors should do next.");
  const facts = String(b.facts || "").trim().slice(0, 8000);
  const custom = site.theme?.mode === "custom";
  const rules = site.is_default ? BRAND_RULES : brandRules(site);
  // A real page of this site shows the AI the markup patterns to reuse.
  const sample = (await many("SELECT slug, html FROM pages WHERE site_id = $1 AND status = 'published' AND slug NOT IN ('home','404') AND length(html) BETWEEN 3000 AND 40000 ORDER BY updated_at DESC LIMIT 1", [site.id]))[0];
  const design = custom
    ? `This site has its own design. Use the class names from its stylesheet and the sample page.\n<site_stylesheet>\n${String(site.theme?.css || "").slice(0, 20000)}\n</site_stylesheet>`
    : `Design system (use it, no CSS frameworks): wrappers .wrap; sections <section> or <section class="tint">; hero .page-hero with .hero-text, .crumbs, .eyebrow, h1, .lead and .answer;
grids .grid.g2/.g3/.g4 with .card; buttons .btn.btn-primary / .btn-ghost / .btn-green in .btn-row; .faq with <details>/<summary>; .steps; .checklist; .side-card; .notice; .muted.`;
  const system = `${rules}

You write the HTML body of ONE new page of the ${site.name} website. It sits inside <main> between the site header and footer.
${design}
Rules: exactly one <h1>; headings in order; a breadcrumb in the hero; short paragraphs; a clear call to action near the end${site.is_default ? " linking to /request-a-demo/" : ""};
an FAQ with 3-5 questions when it suits the page; alt text on any image; no <script> tags or inline event handlers; links to other pages use paths like /about-us/.
Use only facts from the brief and the approved facts. Never invent prices, statistics, names, addresses, phone numbers or results: where one is needed write [Add: what is needed].`;
  const prompt = `Brief from the editor:
<brief>
${brief}
</brief>
${facts ? `Approved facts (use as written):\n<facts>\n${facts}\n</facts>\n` : ""}${sample ? `A published page of this site, for markup patterns only (do not copy its text):\n<sample_page slug="${sample.slug}">\n${sample.html.slice(0, 30000)}\n</sample_page>\n` : ""}
Reply with:
<title>page name, max 70 characters</title>
<slug>short-url-slug</slug>
<meta_title>SEO title, 30-60 characters</meta_title>
<meta_description>110-160 characters</meta_description>
<focus_keyword>main search phrase</focus_keyword>
<summary>2-4 short lines: what the page contains and anything the editor must fill in or check</summary>
<html_output>the complete page body HTML</html_output>`;
  const { text, model, stopReason } = await callClaude({ system, prompt, maxTokens: 24000 });
  if (stopReason === "max_tokens") throw new HttpError(502, "The page came out too long. Ask for a shorter page or fewer sections.");
  const html = extractTag(text, "html_output");
  if (!html) throw new HttpError(502, "Claude did not return a page. Try describing it differently.");
  const title = (extractTag(text, "title") || "New page").slice(0, 200);
  return json({
    title,
    slug: slugify(extractTag(text, "slug") || title),
    meta_title: (extractTag(text, "meta_title") || title).slice(0, 200),
    meta_description: (extractTag(text, "meta_description") || "").slice(0, 400),
    focus_keyword: (extractTag(text, "focus_keyword") || "").slice(0, 120),
    summary: extractTag(text, "summary"),
    html: cleanPageHtml(html),
    model,
  });
});
