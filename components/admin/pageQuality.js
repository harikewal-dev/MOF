/**
 * SEO and quality checks for one page, worked out in the browser from its HTML and settings.
 * Each check: { id, label, state: "ok" | "warn" | "bad", detail, weight }. Score = weighted share of passed checks.
 */

const RISKY = [
  "guarantee", "guaranteed", "100% accurate", "100% success", "cure", "cures", "miracle", "risk-free", "risk free",
  "never miss", "never fails", "no risk", "best in the country", "#1 ", "number one", "fully hipaa certified", "hipaa certified", "fda approved",
];

function syllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const m = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, m ? m.length : 1);
}

/** Flesch-Kincaid grade level of plain text. */
export function readingGrade(text) {
  const sentences = Math.max(1, (text.match(/[.!?]+(\s|$)/g) || []).length);
  const words = text.match(/[A-Za-z][A-Za-z'-]*/g) || [];
  if (words.length < 30) return null;
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return Math.max(0, 0.39 * (words.length / sentences) + 11.8 * (syl / words.length) - 15.59);
}

export function pageQuality(page, html) {
  const doc = new DOMParser().parseFromString(`<body>${html || ""}</body>`, "text/html");
  doc.querySelectorAll("script,style,noscript").forEach((n) => n.remove());
  const text = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  const words = text ? text.split(" ").length : 0;
  const lower = text.toLowerCase();
  const h1s = [...doc.querySelectorAll("h1")];
  const imgs = [...doc.querySelectorAll("img")];
  const noAlt = imgs.filter((i) => !(i.getAttribute("alt") || "").trim() && i.getAttribute("role") !== "presentation" && i.getAttribute("aria-hidden") !== "true");
  const links = [...doc.querySelectorAll("a[href]")].map((a) => a.getAttribute("href"));
  const internal = links.filter((h) => /^\/(?!\/)/.test(h) || /medicalofficeforce\.com/.test(h));
  const headings = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName[1]));
  const skipped = headings.some((lvl, i) => i > 0 && lvl > headings[i - 1] + 1);
  const title = String(page.meta_title || page.title || "");
  const desc = String(page.meta_description || "");
  const kw = String(page.focus_keyword || "").trim().toLowerCase();
  // Each heading, paragraph, list item, cell and button counts as its own sentence for the reading grade.
  const blocks = [...doc.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,td,th,summary,blockquote,figcaption,a.btn,button,dt,dd")]
    .filter((el) => !el.querySelector("p,li,h1,h2,h3,h4,h5,h6"))
    .map((el) => el.textContent.replace(/\s+/g, " ").trim()).filter(Boolean)
    .map((t) => (/[.!?:]$/.test(t) ? t : t + "."));
  const grade = readingGrade(blocks.length ? blocks.join(" ") : text);
  const risky = RISKY.filter((w) => lower.includes(w));
  const hasFaq = !!doc.querySelector("details summary, .faq, [itemtype*='FAQPage']") || /frequently asked/i.test(text);
  const hasCta = links.some((h) => /request-a-demo|book|contact|tel:|mailto:/.test(h)) || !!doc.querySelector(".btn, .button, a.cta");

  const checks = [];
  const add = (id, label, state, detail, weight = 1) => checks.push({ id, label, state, detail, weight });
  add("title", "SEO title length", title.length >= 30 && title.length <= 60 ? "ok" : title ? "warn" : "bad", `${title.length} characters (aim for 30 to 60)`, 2);
  add("desc", "Meta description length", desc.length >= 110 && desc.length <= 160 ? "ok" : desc ? "warn" : "bad", `${desc.length} characters (aim for 110 to 160)`, 2);
  add("h1", "Exactly one main heading (H1)", h1s.length === 1 ? "ok" : "bad", h1s.length === 1 ? `"${h1s[0].textContent.trim().slice(0, 60)}"` : `${h1s.length} found`, 2);
  add("order", "Headings in order", skipped ? "warn" : "ok", skipped ? "A heading level is skipped (for example H2 straight to H4)" : "No levels skipped");
  add("alt", "Images have alt text", noAlt.length ? "bad" : "ok", imgs.length ? (noAlt.length ? `${noAlt.length} of ${imgs.length} image(s) need a description` : `${imgs.length} image(s), all described`) : "No images", 1.5);
  add("words", "Enough useful content", words >= 300 ? "ok" : words >= 150 ? "warn" : "bad", `${words} words (aim for 300 or more)`, 1.5);
  add("read", "Readable for patients and practice staff", grade === null ? "warn" : grade <= 9 ? "ok" : grade <= 12 ? "warn" : "bad", grade === null ? "Too little text to measure" : `Reading grade ${grade.toFixed(1)} (aim for 9 or lower)`);
  if (kw) {
    const where = { title: title.toLowerCase().includes(kw), description: desc.toLowerCase().includes(kw), H1: h1s.some((h) => h.textContent.toLowerCase().includes(kw)), "first paragraph": (doc.querySelector("p")?.textContent || "").toLowerCase().includes(kw) };
    const hit = Object.values(where).filter(Boolean).length;
    add("kw", `Focus keyword "${kw}"`, hit >= 3 ? "ok" : hit >= 1 ? "warn" : "bad", Object.entries(where).map(([k, v]) => `${k}: ${v ? "yes" : "no"}`).join(", "), 1.5);
  } else add("kw", "Focus keyword", "warn", "Set a focus keyword in SEO & settings to check its placement", 1.5);
  add("links", "Links to other pages", internal.length >= 2 ? "ok" : "warn", `${internal.length} internal link(s) (aim for 2 or more)`);
  add("faq", "FAQ section (rich results and AI answers)", hasFaq ? "ok" : "warn", hasFaq ? "Found" : "Add an FAQ with common questions");
  add("cta", "Clear call to action", hasCta ? "ok" : "warn", hasCta ? "Found a button or contact link" : "Add a button to book, call or contact");
  add("index", "Page can be found by search engines", page.noindex || page.status === "draft" ? "warn" : "ok", page.status === "draft" ? "Draft: hidden from visitors" : page.noindex ? "Hidden from search engines (noindex)" : "Indexable");
  add("risky", "Wording to review", risky.length ? "bad" : "ok", risky.length ? `Check these claims: ${risky.map((w) => `"${w.trim()}"`).join(", ")}` : "No risky medical or compliance claims found", 1.5);

  const total = checks.reduce((n, c) => n + c.weight, 0);
  const got = checks.reduce((n, c) => n + c.weight * (c.state === "ok" ? 1 : c.state === "warn" ? 0.5 : 0), 0);
  return { score: Math.round((got / total) * 100), checks, words, grade };
}
