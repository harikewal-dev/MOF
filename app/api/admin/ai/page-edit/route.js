import { requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { callClaude, extractTag, BRAND_RULES, brandRules } from "@/lib/claude";
import { cleanPageHtml } from "@/lib/text";

export const maxDuration = 300;

const SYSTEM = `${BRAND_RULES}

You are editing the HTML of one page of the Medical Office Force website. The page body sits inside <main> between the site header and footer.
Design system (keep using it, do not add new CSS frameworks): wrappers .wrap; sections <section> or <section class="tint">; hero .page-hero with .hero-text, .crumbs, .eyebrow, h1, .lead and .answer;
grids .grid.g2/.g3/.g4 with .card; buttons .btn.btn-primary / .btn-ghost / .btn-green in .btn-row; .faq with <details>/<summary>; .steps; .checklist; .side-card; .notice; .muted.
Rules: keep everything the editor did not ask to change exactly as it is; keep links working; no <script> tags or inline event handlers; keep exactly one <h1>;
keep accessible markup (alt text, headings in order, labels). Inline style attributes and a <style> block are allowed when the editor asks for a visual change.`;

/** For a site with its own design: the rules plus that site's own stylesheet, so new sections match it. */
function customSystem(site) {
  const css = String(site.theme?.css || "").slice(0, 24000);
  return `${brandRules(site)}

You are editing the HTML of one page of the ${site.name} website. The page body sits inside <main> between the site's own header and footer.
This site has its own design. Use the class names and patterns from its stylesheet and from the existing page HTML; do not introduce a CSS framework.
<site_stylesheet>
${css || "(no stylesheet yet: use simple semantic HTML with inline styles only where the editor asks for a visual change)"}
</site_stylesheet>
Rules: keep everything the editor did not ask to change exactly as it is; keep links working; no <script> tags or inline event handlers; keep exactly one <h1>;
keep accessible markup (alt text, headings in order, labels). Inline style attributes and a <style> block are allowed when the editor asks for a visual change.`;
}

export const POST = handler(async (request) => {
  const { site } = await requireSite(request, "editor");
  const system = site.theme?.mode === "custom" ? customSystem(site) : site.is_default ? SYSTEM : SYSTEM.replace("Medical Office Force website", `${site.name} website`).replace(BRAND_RULES, brandRules(site));
  const b = await body(request);
  const instruction = String(b.instruction || "").trim();
  if (!instruction) throw new HttpError(400, "Tell Claude what to change.");
  const html = String(b.html || "");
  if (html.length > 180000) throw new HttpError(400, "This page is too large to edit in one go. Ask for a change to one section and paste only that section.");
  const prompt = `Page: /${b.slug || ""}
Editor's request: ${instruction}

Current HTML:
<current_html>
${html}
</current_html>

Reply with:
<summary>2-4 short bullet lines describing exactly what you changed, and anything the editor must verify (facts, figures, claims)</summary>
<html_output>the complete revised HTML for the page body</html_output>`;
  const { text, model, stopReason } = await callClaude({ system, prompt, maxTokens: 32000 });
  if (stopReason === "max_tokens") throw new HttpError(502, "The page is too long for one edit. Ask for a change to one section.");
  const out = extractTag(text, "html_output");
  if (!out) throw new HttpError(502, "Claude did not return the page HTML. Try rephrasing the request.");
  return json({ html: cleanPageHtml(out), summary: extractTag(text, "summary"), model });
});
