import { slugify } from "./text";

/**
 * Public addresses follow the old WordPress structure exactly, so search rankings carry over:
 * pages and blog posts live at /<slug>/, categories at /category/<slug>/, always with a trailing slash.
 */
export const pageUrl = (slug) => (!slug || slug === "home" ? "/" : `/${slug}/`);
export const postUrl = (slug) => `/${slug}/`;
export const categoryUrl = (name) => `/category/${slugify(name)}/`;

/** Adds the trailing slash to an internal link: "/about-us" → "/about-us/", "/x?a=1#b" → "/x/?a=1#b". Leaves files, anchors and other sites alone. */
export function withSlash(href) {
  const h = String(href ?? "");
  const m = h.match(/^(\/[^?#]*?)([?#].*)?$/);
  if (!m || h.startsWith("//")) return h;
  let [, path, rest = ""] = m;
  // Older links to /blog/<post> point straight at the post's own address.
  const post = path.match(/^\/blog\/([a-z0-9-]+)\/?$/i);
  if (post && post[1] !== "page") path = `/${post[1]}`;
  if (path.endsWith("/") || /\.[a-z0-9]{2,5}$/i.test(path) || path.startsWith("/api/")) return h;
  return `${path}/${rest}`;
}

/** Same as withSlash for every internal href="..." inside a block of HTML. */
export function slashLinks(html) {
  return String(html || "").replace(/(\shref\s*=\s*)(["'])(\/[^"']*)\2/gi, (all, pre, q, url) => `${pre}${q}${withSlash(url)}${q}`);
}
