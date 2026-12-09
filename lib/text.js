import sanitizeHtml from "sanitize-html";
import { marked } from "marked";

export function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export function decodeEntities(s) {
  return String(s || "")
    .replace(/&#0?38;|&amp;/g, "&")
    .replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8216;|&lsquo;/g, "‘")
    .replace(/&#8220;|&ldquo;/g, "“")
    .replace(/&#8221;|&rdquo;/g, "”")
    .replace(/&#8211;|&ndash;/g, "–")
    .replace(/&#8212;|&mdash;/g, "—")
    .replace(/&#8230;|&hellip;/g, "…")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export function stripTags(html) {
  return decodeEntities(String(html || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

export function excerptFrom(html, len = 180) {
  const t = stripTags(html);
  return t.length > len ? t.slice(0, len).replace(/\s+\S*$/, "") + "…" : t;
}

/** Article HTML: no scripts, styles, iframes except YouTube/Vimeo, no event handlers. */
export function cleanArticleHtml(html) {
  return sanitizeHtml(String(html || ""), {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "figure", "figcaption", "h1", "h2", "iframe", "span", "video", "source"]),
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "title"],
      img: ["src", "alt", "title", "width", "height", "loading"],
      iframe: ["src", "width", "height", "allow", "allowfullscreen", "title", "frameborder"],
      video: ["src", "controls", "width", "height", "poster"],
      source: ["src", "type"],
      td: ["colspan", "rowspan"], th: ["colspan", "rowspan", "scope"],
      "*": ["id"],
    },
    allowedIframeHostnames: ["www.youtube.com", "youtube.com", "player.vimeo.com", "www.youtube-nocookie.com"],
    allowedSchemes: ["http", "https", "mailto", "tel"],
    transformTags: {
      a: (tag, attribs) => {
        const external = /^https?:\/\//.test(attribs.href || "") && !/medicalofficeforce\.com/.test(attribs.href || "");
        return { tagName: "a", attribs: external ? { ...attribs, target: "_blank", rel: "noopener" } : attribs };
      },
    },
  });
}

export function markdownToHtml(md) {
  return cleanArticleHtml(marked.parse(String(md || ""), { gfm: true, breaks: false }));
}

/** Page HTML written by admins or Claude: removes scripts and inline event handlers, keeps classes and styles. */
export function cleanPageHtml(html, { allowScripts = false } = {}) {
  let s = String(html || "");
  if (allowScripts) return s.replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  // Structured data for Google (JSON-LD) is data, not code, so it stays.
  s = s.replace(/<script\b(?![^>]*type=["']application\/ld\+json["'])[\s\S]*?<\/script>/gi, "");
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  s = s.replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
  return s;
}
