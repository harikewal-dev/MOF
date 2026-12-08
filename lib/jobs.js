import { slugify, markdownToHtml, cleanArticleHtml, excerptFrom } from "./text";

export const LOCATION_TYPES = ["Remote", "Hybrid", "On-site"];
export const EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Temporary", "Internship"];

export function normalizeJob(b, cur = {}) {
  const title = String(b.title ?? cur.title ?? "").trim().slice(0, 200);
  const html = b.description_markdown !== undefined && b.editor === "markdown"
    ? markdownToHtml(b.description_markdown)
    : cleanArticleHtml(b.description_html ?? cur.description_html ?? "");
  const method = (b.apply_method ?? cur.apply_method) === "link" ? "link" : "form";
  const url = String(b.apply_url ?? cur.apply_url ?? "").trim();
  if (method === "link" && url && !/^https?:\/\//.test(url) && !/^mailto:/.test(url)) throw Object.assign(new Error("The application link must start with https:// or mailto:"), { status: 400 });
  return {
    title,
    slug: slugify(b.slug || cur.slug || title),
    department: String(b.department ?? cur.department ?? "").trim().slice(0, 100),
    location_type: LOCATION_TYPES.includes(b.location_type) ? b.location_type : cur.location_type || "Remote",
    location: String(b.location ?? cur.location ?? "").trim().slice(0, 120),
    employment_type: EMPLOYMENT_TYPES.includes(b.employment_type) ? b.employment_type : cur.employment_type || "Full-time",
    summary: String(b.summary ?? cur.summary ?? "").trim().slice(0, 300) || excerptFrom(html, 200),
    description_html: html,
    apply_method: method,
    apply_url: url,
  };
}
