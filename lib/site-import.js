import { one, query, many } from "./db";
import { HttpError } from "./auth";
import { uploadBuffer, storageEnabled } from "./storage";
import { decodeEntities } from "./text";

/**
 * Imports an existing website exactly as it is ("snapshot"):
 *  - every page in its sitemap, at the same address, as a complete HTML document (same look, same scripts);
 *  - its stylesheets, scripts, images and fonts copied into this platform's storage and served at the same paths
 *    (/wp-content/…, /wp-includes/…), so nothing depends on the old server after the domain moves;
 *  - its contact forms pointed at /api/contact, so messages arrive in this dashboard.
 */
const UA = { "user-agent": "Mozilla/5.0 (compatible; MOF-Website-Import/1.0)", accept: "text/html,application/xhtml+xml,*/*" };
const SKIP_PATH = /^\/(wp-admin|wp-login|wp-json|feed|comments|xmlrpc|elementor-hf|category|tag|author|attachment|cart|checkout|my-account)(\/|$)|\/feed\/?$|\?/i;
const ASSET_DIRS = /^\/(wp-content|wp-includes)\//;
const MAX_ASSET = 15 * 1024 * 1024;

export function originOf(url) {
  let u;
  try { u = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`); } catch { throw new HttpError(400, "Enter the website address, for example https://www.example.com"); }
  if (u.protocol !== "https:" && u.protocol !== "http:") throw new HttpError(400, "Only http(s) websites can be imported.");
  if (process.env.IMPORT_ALLOW_LOCAL !== "1" && (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[)/.test(u.hostname) || u.hostname.endsWith(".internal"))) throw new HttpError(400, "That address can't be imported.");
  return u.origin;
}

async function get(url, { asText = true } = {}) {
  const res = await fetch(url, { headers: UA, redirect: "follow", cache: "no-store" });
  // Never copy from this platform itself (after a domain has moved here).
  if (res.headers.get("x-mof-platform")) throw new Error("points to this platform");
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return asText ? res.text() : res;
}

const locs = (xml) => [...String(xml).matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]\s]+)/g)].map((m) => decodeEntities(m[1]));

/** Every page address of the site: from its sitemaps, or by following the links on the home page. */
export async function discover(origin) {
  const host = new URL(origin).hostname.replace(/^www\./, "");
  const same = (u) => { try { const x = new URL(u, origin); return x.hostname.replace(/^www\./, "") === host ? x : null; } catch { return null; } };
  const paths = new Set(["/"]);
  let sitemaps = [];
  for (const p of ["/sitemap_index.xml", "/wp-sitemap.xml", "/sitemap.xml"]) {
    try { const x = await get(origin + p); if (/<(sitemapindex|urlset)/.test(x)) { sitemaps = /<sitemapindex/.test(x) ? locs(x) : [origin + p]; break; } } catch {}
  }
  for (const sm of sitemaps.slice(0, 20)) {
    if (/(elementor-hf|category|post_tag|tag|author|attachment|product_cat)-sitemap/i.test(sm)) continue;
    try {
      const x = await get(sm);
      for (const l of locs(x)) { const u = same(l); if (u && !/\.(png|jpe?g|gif|webp|svg|pdf)$/i.test(u.pathname) && !SKIP_PATH.test(u.pathname)) paths.add(u.pathname.endsWith("/") ? u.pathname : u.pathname + "/"); }
    } catch {}
  }
  if (paths.size < 2) {
    const home = await get(origin + "/");
    for (const m of home.matchAll(/href=["']([^"'#]+)["']/gi)) {
      const u = same(m[1]);
      if (u && !/\.[a-z0-9]{2,5}$/i.test(u.pathname) && !SKIP_PATH.test(u.pathname)) paths.add(u.pathname.endsWith("/") ? u.pathname : u.pathname + "/");
    }
  }
  return [...paths].slice(0, 400);
}

/** Copies one file from the old site into storage once; later pages reuse the copy. */
async function mirror(siteId, absUrl, transform) {
  const clean = absUrl.split("#")[0];
  const hit = await one("SELECT url FROM media WHERE site_id = $1 AND source_url = $2", [siteId, clean]);
  if (hit) return hit.url;
  const res = await get(clean, { asText: false });
  const type = (res.headers.get("content-type") || "application/octet-stream").split(";")[0];
  let buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_ASSET) throw new Error("too large");
  if (transform) buf = Buffer.from(await transform(buf.toString("utf8"), type), "utf8");
  const name = new URL(clean).pathname.split("/").pop() || "file";
  const url = await uploadBuffer(`sites/${siteId}${new URL(clean).pathname}`.replace(/\/+/g, "/"), buf, type, { exactKey: true, name });
  await query("INSERT INTO media (site_id, source_url, url, filename, content_type, size, title) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (site_id, source_url) DO UPDATE SET url = EXCLUDED.url",
    [siteId, clean, url, name, type, buf.length, "Imported: " + new URL(clean).pathname]);
  return url;
}

/** Absolute links to the old site → root-relative, so the pages work on any domain (and in preview). Also inside escaped JSON. */
function relativize(text, origin) {
  const host = new URL(origin).host.replace(/^www\./, "").replace(/\./g, "\\.");
  const pre = `(?:https?:)?//(?:www\\.)?${host}`;
  const preEsc = `(?:https?:)?\\\\/\\\\/(?:www\\.)?${host}`;
  return String(text)
    .replace(new RegExp(`${pre}(?=/)`, "gi"), "")
    .replace(new RegExp(`${pre}(?=["'\\s<)])`, "gi"), "/")
    .replace(new RegExp(`${preEsc}(?=\\\\/)`, "gi"), "")
    .replace(new RegExp(`${preEsc}(?=["'])`, "gi"), "\\/");
}

/** Every /wp-content/… or /wp-includes/… file a page (or stylesheet) refers to. */
function assetPaths(text) {
  const out = new Set();
  for (const m of String(text).matchAll(/(?:\\?\/)(wp-content|wp-includes)(?:\\?\/)[^"'\s)<>,]+/g)) {
    let p = m[0].replace(/\\\//g, "/").replace(/&amp;/g, "&").split("?")[0];
    if (!p.startsWith("/")) p = "/" + p;
    if (/\.(css|js|png|jpe?g|gif|webp|svg|avif|ico|woff2?|ttf|otf|eot|mp4|webm|pdf|json)$/i.test(p)) out.add(p);
  }
  return [...out];
}

/** Stylesheets point to their own fonts and images with relative paths; absolute ones are made root-relative too. */
async function copyCss(siteId, origin, path) {
  return mirror(siteId, origin + path, async (css) => {
    const rel = relativize(css, origin);
    const base = new URL(path, origin);
    for (const m of rel.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      const ref = m[1].trim();
      if (/^(data:|https?:|\/\/|#)/i.test(ref)) continue;
      const abs = new URL(ref, base);
      if (ASSET_DIRS.test(abs.pathname)) await mirror(siteId, origin + abs.pathname).catch(() => {});
    }
    for (const m of rel.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)/g)) {
      const abs = new URL(m[1], base);
      if (ASSET_DIRS.test(abs.pathname) && abs.pathname.endsWith(".css")) await copyCss(siteId, origin, abs.pathname).catch(() => {});
    }
    return rel;
  });
}

const FORM_GUARD = `<script data-mof-form-guard>window.addEventListener("submit",function(e){var f=e.target;if(f&&f.getAttribute&&f.getAttribute("data-mof-form")!==null){e.stopImmediatePropagation();}},true);</script>`;

/** Forms that posted to WordPress now post to this platform; field names are kept (the contact endpoint understands them). */
function rewriteForms(doc) {
  let n = 0;
  const out = doc.replace(/<form\b([^>]*)>/gi, (tag, attrs) => {
    if (/role=["']search["']|class=["'][^"']*search/i.test(attrs) || /action=["'][^"']*[?&]s=/i.test(attrs)) return tag;
    n++;
    const a = attrs.replace(/\s(action|method)=("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    return `<form${a} action="/api/contact" method="post" data-mof-form>`;
  });
  return { html: n ? out.replace(/<\/body>/i, `${FORM_GUARD}</body>`) : out, forms: n };
}

/** Imports one page: returns its slug and what was copied. */
export async function importPage(site, origin, path) {
  const raw = await get(origin + path);
  let doc = relativize(raw, origin);
  // WordPress bits that only work on WordPress.
  doc = doc
    .replace(/<link[^>]+rel=["'](?:EditURI|wlwmanifest|pingback|shortlink|https:\/\/api\.w\.org\/)["'][^>]*>/gi, "")
    .replace(/<link[^>]+(?:application\/json\+oembed|text\/xml\+oembed)[^>]*>/gi, "")
    .replace(/<link[^>]+href=["']\/wp-json\/[^"']*["'][^>]*>/gi, "")
    .replace(/<div id="wpadminbar"[\s\S]*?<\/div>\s*<\/div>/i, "");
  const assets = assetPaths(doc);
  let copied = 0, failed = 0;
  for (const p of assets) {
    try {
      if (p.endsWith(".css")) await copyCss(site.id, origin, p); else await mirror(site.id, origin + p);
      copied++;
    } catch { failed++; }
  }
  const f = rewriteForms(doc);
  doc = f.html;
  const title = decodeEntities((doc.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim());
  const desc = decodeEntities(doc.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i)?.[1] || doc.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i)?.[1] || "");
  const noindex = /<meta[^>]+name=["']robots["'][^>]+noindex/i.test(doc);
  const slug = path.replace(/^\/+|\/+$/g, "") || "home";
  await query(
    `INSERT INTO pages (site_id, slug, title, meta_title, meta_description, html, status, noindex, source, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,'published',$7,'import','Website import')
     ON CONFLICT (site_id, slug) DO UPDATE SET title = EXCLUDED.title, meta_title = EXCLUDED.meta_title, meta_description = EXCLUDED.meta_description,
       html = EXCLUDED.html, noindex = EXCLUDED.noindex, updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [site.id, slug, title.split(/\s[|–-]\s/)[0].slice(0, 200) || slug, title.slice(0, 200), desc.slice(0, 400), doc, noindex]
  );
  return { slug, assets: assets.length, copied, failed, forms: f.forms, bytes: doc.length };
}

/** A single file on demand (see lib/asset-route.js). */
export async function copyAsset(siteId, origin, rel) {
  return rel.endsWith(".css") ? copyCss(siteId, origin, rel) : mirror(siteId, origin + rel);
}

/** After the pages: archive addresses (category, author, tag) go to the blog page, and a 404 page is added if missing. */
export async function finishImport(site, origin) {
  const blog = await one("SELECT slug FROM pages WHERE site_id = $1 AND slug IN ('blog','post','posts','news','articles') ORDER BY slug LIMIT 1", [site.id]);
  const to = blog ? `/${blog.slug}/` : "/";
  for (const src of ["/category", "/tag", "/author"]) {
    await query("INSERT INTO redirects (site_id, source, destination) VALUES ($1,$2,$3) ON CONFLICT (site_id, source) DO NOTHING", [site.id, src, to]);
  }
  // A thank-you page for the contact forms: the site's own contact (or home) page with a confirmation message on top.
  const base = await one("SELECT html FROM pages WHERE site_id = $1 AND slug IN ('contact','contact-us','home') ORDER BY slug = 'home', slug LIMIT 1", [site.id]);
  if (base && !(await one("SELECT 1 FROM pages WHERE site_id = $1 AND slug = 'thank-you'", [site.id]))) {
    const note = `<div role="status" style="margin:0;padding:18px 20px;background:#ecfdf5;color:#065f46;font:600 17px/1.4 system-ui,sans-serif;text-align:center;border-bottom:1px solid #a7f3d0">Thank you. Your message has been sent and we'll get back to you soon.</div>`;
    const html = base.html.replace(/<title>[\s\S]*?<\/title>/i, `<title>Thank you</title>`).replace(/<body([^>]*)>/i, `<body$1>${note}`);
    await query("INSERT INTO pages (site_id, slug, title, meta_title, html, status, noindex, source, updated_by) VALUES ($1,'thank-you','Thank you','Thank you',$2,'published',true,'import','Website import')", [site.id, html]);
  }
  const pages = await many("SELECT slug FROM pages WHERE site_id = $1", [site.id]);
  return { pages: pages.length, blog: to };
}

export function assertStorage() {
  if (!storageEnabled()) throw new HttpError(400, "File storage isn't connected (Vercel Blob or Amazon S3), so the site's images and files can't be copied.");
}
