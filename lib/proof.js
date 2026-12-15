import { getSetting } from "./settings";

/**
 * Testimonials and case studies, rendered into CMS pages wherever the page HTML has
 * <section data-block="mof-proof" data-focus="rcm|care"></section> (focus puts the most relevant ones first).
 * Case studies appear only once one is published in the dashboard.
 */
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Headings in two colours, like the rest of the site: "First part|second part" sets the split;
// without "|", the split falls before the last " and ".
function twoTone(text) {
  const t = String(text);
  let i = t.indexOf("|"), a, b;
  if (i >= 0) { a = t.slice(0, i).trim(); b = t.slice(i + 1).trim(); }
  else { i = t.lastIndexOf(" and "); if (i <= 0) return esc(t); a = t.slice(0, i); b = t.slice(i + 1); }
  return `${esc(a)} <span class="hl">${esc(b)}</span>`;
}
const safeUrl = (u) => (/^(https:\/\/|\/)/.test(String(u || "")) ? esc(u) : "");
const initials = (name) => String(name).replace(/^(dr\.?\s+)/i, "").split(/[\s,]+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function sortByFocus(list, focus) {
  if (!focus) return list;
  return [...list].sort((a, b) => (String(b.tags || "").includes(focus) ? 1 : 0) - (String(a.tags || "").includes(focus) ? 1 : 0));
}

function testimonialCard(t) {
  const photo = safeUrl(t.photo);
  const profile = safeUrl(t.profileUrl);
  return `<figure class="tm-card">
  <svg class="tm-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M13 8H7a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h3v1a3 3 0 0 1-3 3H6v4h1a7 7 0 0 0 7-7V9a1 1 0 0 0-1-1Zm15 0h-6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h3v1a3 3 0 0 1-3 3h-1v4h1a7 7 0 0 0 7-7V9a1 1 0 0 0-1-1Z"/></svg>
  <blockquote><p>${esc(t.quote)}</p></blockquote>
  <figcaption>
    ${photo ? `<img src="${photo}" alt="${esc(t.name)}" width="52" height="52" loading="lazy" decoding="async" onerror="this.outerHTML='<span class=&quot;tm-initials&quot; aria-hidden=&quot;true&quot;>${esc(initials(t.name))}</span>'">` : `<span class="tm-initials" aria-hidden="true">${esc(initials(t.name))}</span>`}
    <span class="tm-who"><b>${esc(t.name)}</b><small>${esc(t.role)}</small>${profile ? `<a href="${profile}" target="_blank" rel="noopener nofollow">View profile on ${esc(t.profileLabel || "their website")} <span aria-hidden="true">↗</span></a>` : ""}</span>
  </figcaption>
</figure>`;
}

function caseStudyCard(c) {
  const results = (c.results || []).filter((r) => r.value && r.label).slice(0, 3);
  return `<article class="cs-card">
  <div class="cs-top">
    <span class="cs-tag">${esc(c.practiceType)}${c.location ? ` · ${esc(c.location)}` : ""}</span>
    ${c.services ? `<span class="cs-svc">${esc(c.services)}</span>` : ""}
  </div>
  <h3>${esc(c.title)}</h3>
  ${results.length ? `<dl class="cs-results">${results.map((r) => `<div><dt>${esc(r.value)}</dt><dd>${esc(r.label)}</dd></div>`).join("")}</dl>` : ""}
  <div class="cs-story">
    ${c.challenge ? `<p><b>The challenge.</b> ${esc(c.challenge)}</p>` : ""}
    ${c.solution ? `<p><b>What we did.</b> ${esc(c.solution)}</p>` : ""}
  </div>
  ${c.quote ? `<blockquote class="cs-quote"><p>“${esc(c.quote)}”</p>${c.quoteBy ? `<cite>${esc(c.quoteBy)}</cite>` : ""}</blockquote>` : ""}
  ${c.period ? `<p class="cs-note">${esc(c.period)}</p>` : ""}
</article>`;
}

export function renderProof(proof, { focus = "", compact = false } = {}) {
  const testimonials = sortByFocus((proof?.testimonials || []).filter((t) => t?.quote && t?.name && t.hidden !== true), focus);
  const cases = sortByFocus((proof?.caseStudies || []).filter((c) => c?.published && c?.title), focus);
  if (!testimonials.length && !cases.length) return "";
  const list = compact ? testimonials.slice(0, 2) : testimonials;
  return `<section class="proof${compact ? " proof-compact" : ""}" aria-labelledby="proof-title">
  <div class="wrap">
    <div class="proof-head">
      <p class="eyebrow">Proven results</p>
      <h2 id="proof-title">${twoTone(proof.heading || "Trusted by physicians and practice owners")}</h2>
      ${proof.intro && !compact ? `<p class="lead">${esc(proof.intro)}</p>` : ""}
    </div>
    ${list.length ? `<div class="tm-grid">${list.map(testimonialCard).join("")}</div>` : ""}
    ${cases.length && !compact ? `<div class="cs-head"><h3>Case studies</h3><p>Real practices, real numbers.</p></div><div class="cs-grid">${cases.slice(0, 3).map(caseStudyCard).join("")}</div>${cases.length > 3 ? `<p class="cs-more"><a href="/case-studies/">See all case studies →</a></p>` : ""}` : ""}
  </div>
</section>`;
}

export { caseStudyCard, testimonialCard };

/** Replaces every mof-proof marker in a page's HTML. */
export async function withProof(html) {
  if (!/data-block="mof-proof"/.test(html)) return html;
  const proof = await getSetting("proof").catch(() => null);
  return html.replace(/<section[^>]*data-block="mof-proof"[^>]*>[\s\S]*?<\/section>/g, (tag) => {
    const focus = tag.match(/data-focus="([a-z-]+)"/)?.[1] || "";
    const compact = /data-compact/.test(tag);
    return renderProof(proof, { focus, compact });
  });
}
