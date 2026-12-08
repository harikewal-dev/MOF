import { markdownToHtml, cleanArticleHtml, slugify, excerptFrom } from "./text";

export function normalizePost(b, cur = {}) {
  const format = b.body_format === "html" ? "html" : b.body_format === "markdown" ? "markdown" : cur.body_format || "markdown";
  const md = String(b.body_markdown ?? cur.body_markdown ?? "");
  const html = format === "markdown" ? markdownToHtml(md) : cleanArticleHtml(b.body_html ?? cur.body_html ?? "");
  const list = (v, d) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : d || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 20);
  const title = String(b.title ?? cur.title ?? "").trim().slice(0, 250);
  return {
    title,
    slug: slugify(b.slug || cur.slug || title),
    excerpt: String(b.excerpt ?? cur.excerpt ?? "").trim().slice(0, 400) || excerptFrom(html, 200),
    body_format: format,
    body_markdown: md,
    body_html: html,
    featured_image: String(b.featured_image ?? cur.featured_image ?? "").trim(),
    featured_alt: String(b.featured_alt ?? cur.featured_alt ?? "").trim().slice(0, 250),
    author_name: String(b.author_name ?? cur.author_name ?? "").trim().slice(0, 120),
    categories: list(b.categories, cur.categories),
    tags: list(b.tags, cur.tags),
    meta_title: String(b.meta_title ?? cur.meta_title ?? "").trim().slice(0, 200),
    meta_description: String(b.meta_description ?? cur.meta_description ?? "").trim().slice(0, 320),
    published_at: b.published_at ? new Date(b.published_at) : cur.published_at || null,
  };
}

export function missingForPublish(p) {
  const miss = [];
  if (!p.title) miss.push("title");
  if (!p.slug) miss.push("URL slug");
  if (!p.body_html || p.body_html.length < 50) miss.push("body content");
  if (!p.author_name) miss.push("author");
  if (!p.categories.length) miss.push("a category");
  if (!p.meta_title) miss.push("meta title");
  if (!p.meta_description) miss.push("meta description");
  if (!p.featured_image) miss.push("featured image");
  return miss;
}
