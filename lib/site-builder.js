import { callClaude, extractJson, extractTag } from "./claude";
import { HttpError } from "./auth";
import { cleanPageHtml, slugify } from "./text";

/**
 * Builds a whole website from a written brief, in small steps so each fits in one request:
 *   1. plan  — pages, colors, fonts and style (shown to the user to review)
 *   2. theme — stylesheet, header and footer, plus a class guide that every page follows
 *   3. page  — one page at a time, using the class guide
 * Claude may only use facts from the brief; anything unknown becomes a visible [Add: …] placeholder.
 */

const RULES = `Rules for everything you write:
- Use only facts given in the brief. Never invent prices, statistics, years in business, awards, reviews, testimonials, staff names, insurance accepted or medical claims.
- Where a fact is needed but missing, write a short visible placeholder in square brackets, for example [Add: office hours] or [Add: photo of the clinic]. The owner will fill these in.
- Healthcare: no diagnosis, no promises of outcomes, nothing that could breach FTC, HIPAA or state advertising rules.
- Plain, warm, professional English. Short sentences. Accessible: one h1 per page, headings in order, descriptive link text, good color contrast (WCAG AA).`;

export function briefText(b) {
  const lines = [
    `Business name: ${b.name}`,
    b.about && `What they do: ${b.about}`,
    b.audience && `Who it is for: ${b.audience}`,
    b.services && `Services: ${b.services}`,
    b.location && `Location / area served: ${b.location}`,
    b.phone && `Phone: ${b.phone}`,
    b.email && `Email: ${b.email}`,
    b.address && `Address: ${b.address}`,
    b.hours && `Hours: ${b.hours}`,
    b.style && `Look and feel wanted: ${b.style}`,
    b.brand && `Brand color: ${b.brand}`,
    b.pages && `Pages wanted: ${b.pages}`,
    b.extra && `Other notes: ${b.extra}`,
  ];
  return lines.filter(Boolean).join("\n");
}

const HEX = /^#[0-9a-f]{6}$/i;

export async function makePlan(brief) {
  const prompt = `Plan a small, professional website for this business.

<brief>
${briefText(brief)}
</brief>

Return ONLY a JSON object:
{
  "tagline": "one short line for the home page",
  "style": "two sentences describing the visual style you chose and why it fits",
  "palette": {"brand": "#hex", "brandDark": "#hex", "accent": "#hex", "ink": "#hex (text, dark)", "muted": "#hex (secondary text)", "tint": "#hex (light section background)", "bg": "#ffffff"},
  "fonts": {"heading": "a Google Fonts family", "body": "a Google Fonts family"},
  "pages": [
    {"slug": "home", "title": "page title", "navLabel": "Home", "purpose": "what this page must do", "sections": ["hero: …", "…"]}
  ]
}
Pages: 4 to 8, always "home" and "contact"; usually "about" and one page per main service or a single "services" page.
Slugs: lowercase words joined with hyphens. Do not include a 404 or thank-you page (they are added automatically).
Colors: brand and ink must have at least 4.5:1 contrast with white text / white background.`;
  const { text } = await callClaude({ system: RULES, prompt, maxTokens: 4000 });
  const plan = extractJson(text);
  const pages = (Array.isArray(plan.pages) ? plan.pages : [])
    .map((p) => ({ slug: slugify(p.slug || p.title) || "", title: String(p.title || "").slice(0, 120), navLabel: String(p.navLabel || p.title || "").slice(0, 40), purpose: String(p.purpose || "").slice(0, 400), sections: (Array.isArray(p.sections) ? p.sections : []).map((x) => String(x).slice(0, 200)).slice(0, 10) }))
    .filter((p) => p.slug && !["404", "thank-you"].includes(p.slug));
  if (!pages.some((p) => p.slug === "home")) pages.unshift({ slug: "home", title: brief.name, navLabel: "Home", purpose: "Introduce the business", sections: [] });
  if (!pages.some((p) => p.slug === "contact")) pages.push({ slug: "contact", title: "Contact", navLabel: "Contact", purpose: "How to get in touch", sections: [] });
  const pal = plan.palette || {};
  const palette = {};
  for (const k of ["brand", "brandDark", "accent", "ink", "muted", "tint", "bg"]) palette[k] = HEX.test(pal[k] || "") ? pal[k] : null;
  if (HEX.test(brief.brand || "")) palette.brand = brief.brand;
  return {
    tagline: String(plan.tagline || "").slice(0, 160),
    style: String(plan.style || "").slice(0, 500),
    palette: { brand: "#0f766e", brandDark: "#115e59", accent: "#f59e0b", ink: "#1f2937", muted: "#4b5563", tint: "#f3f7f6", bg: "#ffffff", ...Object.fromEntries(Object.entries(palette).filter(([, v]) => v)) },
    fonts: { heading: String(plan.fonts?.heading || "Inter").replace(/[^A-Za-z0-9 ]/g, "").slice(0, 40) || "Inter", body: String(plan.fonts?.body || "Inter").replace(/[^A-Za-z0-9 ]/g, "").slice(0, 40) || "Inter" },
    pages: pages.slice(0, 8),
  };
}

export function fontsHref(fonts) {
  const fam = [...new Set([fonts.heading, fonts.body])].map((f) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@400;500;600;700`).join("&");
  return `https://fonts.googleapis.com/css2?${fam}&display=swap`;
}

/** The stylesheet, header and footer, or a revision of them following an instruction. */
export async function makeTheme({ brief, plan, current, instruction }) {
  const nav = plan.pages.map((p) => `${p.navLabel || p.title} → ${p.slug === "home" ? "/" : `/${p.slug}/`}`).join("\n");
  const task = current
    ? `Revise this website's design as requested. Keep the same class names so existing pages keep working; change only what the request needs.
Request: ${instruction}

<current_css>
${String(current.css || "").slice(0, 40000)}
</current_css>
<current_header>
${current.headerHtml || ""}
</current_header>
<current_footer>
${current.footerHtml || ""}
</current_footer>`
    : `Design the stylesheet, header and footer for this website.

<brief>
${briefText(brief)}
</brief>
Style chosen: ${plan.style}
Palette: ${JSON.stringify(plan.palette)}
Fonts: heading "${plan.fonts.heading}", body "${plan.fonts.body}" (already loaded from Google Fonts)
Navigation (label → link):
${nav}`;
  const prompt = `${task}

Requirements:
- Plain CSS only. Start with :root custom properties: --brand, --brand-dark, --accent, --ink, --ink-strong, --muted, --line, --tint, --bg, --radius, --max, --font-head, --font-body.
- A base stylesheet already gives sensible defaults for: body, headings, .wrap (centered container), main section padding, .lead, .muted, .eyebrow, .grid + .g2/.g3/.g4, .card, .btn + .btn-primary/.btn-ghost, .btn-row, .page-hero, .crumbs, .tint, .prose, .faq details/summary, form fields. Restyle these to fit the design, and add these classes:
  .hero (home page hero, can use .hero-grid for text + visual side by side), .hero-visual (decorative panel made with CSS gradients/shapes, no images), .section-head (centered heading + intro above a grid),
  .feature (card with .feature-icon holding an inline SVG), .split (two columns: text + panel), .steps (numbered <ol>), .stats (row of .stat with <b> value and <span> label),
  .cta-band (full-width colored call to action), .contact-grid (two columns: details + form), .contact-form, .info-list (<ul> of contact details), .notice (soft highlighted box).
- Header: logo text (the business name) linking to "/", the navigation above, and a primary button to the contact page. Mobile (under 860px): a menu that works WITHOUT JavaScript, using <details class="nav-menu"><summary>Menu</summary>…</details> or similar. Use <header class="site-header">.
- Footer: <footer class="site-footer"> with the business name, the contact details from the brief (or [Add: …] placeholders), the navigation links, and "© ${new Date().getFullYear()} ${brief.name}".
- No <script>, no external images, no icon fonts. Responsive, with visible focus styles and AA contrast.

Reply with exactly:
<css>the complete stylesheet</css>
<header>the header HTML</header>
<footer>the footer HTML</footer>
<class_guide>a compact list of the classes pages should use and how (one line each), including the ones listed above</class_guide>`;
  const { text, stopReason } = await callClaude({ system: RULES, prompt, maxTokens: 16000 });
  if (stopReason === "max_tokens") throw new HttpError(502, "The design came out too long. Try again with a simpler style.");
  const css = extractTag(text, "css");
  const headerHtml = extractTag(text, "header");
  const footerHtml = extractTag(text, "footer");
  if (!css || !headerHtml || !footerHtml) throw new HttpError(502, "Claude did not return a complete design. Try again.");
  return {
    css: css.replace(/<\/style/gi, ""),
    headerHtml: cleanPageHtml(headerHtml),
    footerHtml: cleanPageHtml(footerHtml),
    classGuide: extractTag(text, "class_guide") || current?.classGuide || "",
  };
}

export const CONTACT_FORM = `<form class="contact-form" method="post" action="/api/contact" id="form">
  <label for="cf-name">Your name</label><input id="cf-name" name="name" autocomplete="name" required>
  <label for="cf-email">Email</label><input id="cf-email" name="email" type="email" autocomplete="email">
  <label for="cf-phone">Phone</label><input id="cf-phone" name="phone" type="tel" autocomplete="tel">
  <label for="cf-msg">How can we help?</label><textarea id="cf-msg" name="message" rows="5"></textarea>
  <div style="position:absolute;left:-9999px" aria-hidden="true"><label for="cf-web">Website</label><input id="cf-web" name="company_website" tabindex="-1" autocomplete="off"></div>
  <label class="consent"><input type="checkbox" name="consent" value="yes" required> I agree to be contacted about my enquiry. Please don't include medical details.</label>
  <button class="btn btn-primary" type="submit">Send message</button>
</form>`;

/** One page's HTML (the part between header and footer), with its title and description. */
export async function makePage({ brief, plan, theme, page }) {
  const links = plan.pages.map((p) => `${p.title}: ${p.slug === "home" ? "/" : `/${p.slug}/`}`).join("\n");
  const prompt = `Write the "${page.title}" page of this website as HTML.

<brief>
${briefText(brief)}
</brief>
Tagline: ${plan.tagline}
This page: slug "${page.slug}", purpose: ${page.purpose}
Planned sections: ${page.sections.join(" | ") || "(your choice)"}
Other pages to link to:
${links}

<class_guide>
${theme.classGuide || "Use .wrap, .hero, .section-head, .grid .g3, .card, .feature, .split, .steps, .cta-band, .btn .btn-primary, .lead, .eyebrow, .tint, .faq"}
</class_guide>

Requirements:
- Only the page body: a series of <section> elements (use class="tint" on every other section for rhythm), each with a <div class="wrap"> inside. No <html>, <head>, <body>, <main>, header or footer.
- ${page.slug === "home" ? 'Start with <section class="hero"> holding the single <h1>.' : 'Start with <section class="page-hero"> holding breadcrumbs (<nav class="crumbs"><ol><li><a href="/">Home</a></li><li aria-current="page">…</li></ol></nav>) and the single <h1>.'}
- Icons: small inline SVGs (24×24 viewBox, stroke="currentColor") inside .feature-icon. No <img> tags and no external files; where a photo would help, add a .notice box saying [Add: photo of …].
- End with a .cta-band section linking to /contact/ (except on the contact page).
${page.slug === "contact" ? `- Contact page: a .contact-grid with an .info-list of the contact details from the brief (placeholders where missing) and EXACTLY this form, unchanged:\n${CONTACT_FORM}` : ""}
- Internal links end with a slash (/about/). No <script>, no inline event handlers, no <style>.

Reply with exactly:
<meta_title>under 60 characters, including the business name</meta_title>
<meta_description>120 to 155 characters</meta_description>
<html>the page body HTML</html>`;
  const { text, stopReason } = await callClaude({ system: RULES, prompt, maxTokens: 12000 });
  if (stopReason === "max_tokens") throw new HttpError(502, "This page came out too long. Try again.");
  const html = extractTag(text, "html");
  if (!html) throw new HttpError(502, `Claude did not return the ${page.title} page. Try again.`);
  return {
    html: cleanPageHtml(html.replace(/<\/?(html|head|body|main)\b[^>]*>/gi, "")),
    metaTitle: extractTag(text, "meta_title").slice(0, 70) || `${page.title} | ${brief.name}`,
    metaDescription: extractTag(text, "meta_description").slice(0, 170),
  };
}

export function utilityPages(name) {
  const n = String(name).replace(/[<>&]/g, "");
  return [
    { slug: "404", title: "Page not found", noindex: true, html: `<section class="page-hero"><div class="wrap"><h1>Page not found</h1><p class="lead">This page doesn't exist or has moved.</p><div class="btn-row"><a class="btn btn-primary" href="/">Go to the home page</a><a class="btn btn-ghost" href="/contact/">Contact us</a></div></div></section>` },
    { slug: "thank-you", title: "Thank you", noindex: true, html: `<section class="page-hero"><div class="wrap"><h1>Thank you</h1><p class="lead">Your message has reached ${n}. We'll get back to you soon.</p><div class="btn-row"><a class="btn btn-primary" href="/">Back to the home page</a></div></div></section>` },
  ];
}
