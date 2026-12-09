import { one, query, many } from "./db";
import { cleanArticleHtml, decodeEntities, excerptFrom, stripTags, slugify } from "./text";
import { mirrorImage, mirrorImagesInHtml, blobEnabled } from "./blob";
import { HttpError } from "./auth";

export const DEFAULT_WP = "https://www.medicalofficeforce.com";

function base(url) {
  const u = String(url || DEFAULT_WP).trim().replace(/\/+$/, "");
  if (!/^https:\/\//.test(u) && process.env.WP_ALLOW_HTTP !== "true") throw new HttpError(400, "The WordPress address must start with https://");
  return u;
}

async function wpFetch(url) {
  const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "MOF-CMS-Importer/1.0" } });
  if (!res.ok) throw new HttpError(502, `WordPress answered ${res.status} for ${url.replace(/\?.*/, "")}`);
  return { data: await res.json(), total: Number(res.headers.get("x-wp-total") || 0), totalPages: Number(res.headers.get("x-wp-totalpages") || 1) };
}

function termsOf(item, taxonomy) {
  const groups = item?._embedded?.["wp:term"] || [];
  return groups.flat().filter((t) => t && t.taxonomy === taxonomy).map((t) => decodeEntities(t.name));
}

function authorOf(item) {
  if (Array.isArray(item.authors) && item.authors[0]?.display_name) return item.authors[0].display_name;
  const t = termsOf(item, "author");
  if (t[0]) return t[0];
  return item?._embedded?.author?.[0]?.name || "Medical Office Force";
}

/** Saves one WordPress post (REST API shape) as a published post at the same address. */
const hostOf = (b) => new URL(b).hostname.replace(/^www\./, "");

async function savePost(p, { copyImages = true, user = "", siteId = 1, host } = {}) {
  const slug = p.slug;
  const existing = await one("SELECT id, source FROM posts WHERE site_id = $2 AND slug = $1", [slug, siteId]);
  if (existing && existing.source !== "wordpress") {
    return { slug, action: "skipped (edited here)" };
  }
  let html = cleanArticleHtml(p.content?.rendered || "");
  let image = p?._embedded?.["wp:featuredmedia"]?.[0]?.source_url || "";
  const imageAlt = decodeEntities(p?._embedded?.["wp:featuredmedia"]?.[0]?.alt_text || "");
  if (copyImages && blobEnabled()) {
    html = await mirrorImagesInHtml(html, host, siteId);
    if (image) image = await mirrorImage(image, siteId);
  }
  const yoast = p.yoast_head_json || {};
  const row = {
    slug,
    title: decodeEntities(p.title?.rendered || slug),
    excerpt: excerptFrom(p.excerpt?.rendered || p.content?.rendered || "", 200),
    body_html: html,
    featured_image: image,
    featured_alt: imageAlt,
    author_name: authorOf(p),
    categories: termsOf(p, "category"),
    tags: termsOf(p, "post_tag"),
    meta_title: decodeEntities(yoast.title || ""),
    meta_description: decodeEntities(yoast.description || ""),
    published_at: p.date_gmt ? p.date_gmt + "Z" : p.date,
  };
  await query(
    `INSERT INTO posts (slug, title, excerpt, body_format, body_html, featured_image, featured_alt, author_name, categories, tags,
                        meta_title, meta_description, status, source, wp_id, published_at, created_by, reviewed_by, site_id)
     VALUES ($1,$2,$3,'html',$4,$5,$6,$7,$8,$9,$10,$11,'published','wordpress',$12,$13,$14,'WordPress import',$15)
     ON CONFLICT (site_id, slug) DO UPDATE SET title=EXCLUDED.title, excerpt=EXCLUDED.excerpt, body_html=EXCLUDED.body_html,
       featured_image=EXCLUDED.featured_image, featured_alt=EXCLUDED.featured_alt, author_name=EXCLUDED.author_name,
       categories=EXCLUDED.categories, tags=EXCLUDED.tags, meta_title=EXCLUDED.meta_title,
       meta_description=EXCLUDED.meta_description, wp_id=EXCLUDED.wp_id, published_at=EXCLUDED.published_at, updated_at=now()
     WHERE posts.source = 'wordpress'`,
    [row.slug, row.title, row.excerpt, row.body_html, row.featured_image, row.featured_alt, row.author_name, row.categories, row.tags,
     row.meta_title, row.meta_description, p.id, row.published_at, user, siteId]
  );
  // Posts keep their WordPress address /<slug>/, so no redirect is needed.
  return { slug, action: existing ? "updated" : "imported" };
}

/** Imports one page of WordPress posts. Call repeatedly with page = 1, 2, 3 ... until done. */
export async function importPostsPage({ wpUrl, page = 1, perPage = 10, copyImages = true, user = "", siteId = 1 }) {
  const b = base(wpUrl);
  const { data, total, totalPages } = await wpFetch(`${b}/wp-json/wp/v2/posts?per_page=${perPage}&page=${page}&_embed=1&status=publish`);
  const results = [];
  for (const p of data) results.push(await savePost(p, { copyImages, user, siteId, host: hostOf(b) }));
  return { page, total, totalPages, done: page >= totalPages, results };
}

/** Imports all WordPress job openings (WP Job Openings plugin). */
export async function importJobs({ wpUrl, user = "", siteId = 1 }) {
  const b = base(wpUrl);
  const { data } = await wpFetch(`${b}/wp-json/wp/v2/awsm_job_openings?per_page=100&_embed=1`);
  const results = [];
  for (const j of data) {
    const existing = await one("SELECT id, wp_id FROM jobs WHERE site_id = $2 AND slug = $1", [j.slug, siteId]);
    if (existing && !existing.wp_id) {
      results.push({ slug: j.slug, action: "skipped (created here)" });
      continue;
    }
    const html = cleanArticleHtml(j.content?.rendered || "");
    const text = stripTags(html);
    const title = decodeEntities(j.title?.rendered || j.slug);
    const locType = /hybrid/i.test(text) ? "Hybrid" : /\bremote\b/i.test(title + " " + text) ? "Remote" : "On-site";
    const empType = /part[- ]time/i.test(text) ? "Part-time" : /contract/i.test(text) ? "Contract" : "Full-time";
    await query(
      `INSERT INTO jobs (slug, title, location_type, employment_type, summary, description_html, apply_method, status, wp_id, posted_at, site_id)
       VALUES ($1,$2,$3,$4,$5,$6,'form','open',$7,$8,$9)
       ON CONFLICT (site_id, slug) DO UPDATE SET title=EXCLUDED.title, description_html=EXCLUDED.description_html, summary=EXCLUDED.summary,
         wp_id=EXCLUDED.wp_id, updated_at=now()`,
      [j.slug, title, locType, empType, excerptFrom(html, 220), html, j.id, j.date_gmt ? j.date_gmt + "Z" : j.date, siteId]
    );
    results.push({ slug: j.slug, action: existing ? "updated" : "imported" });
  }
  return { results };
}

/** Lists WordPress pages and whether each already exists here. */
export async function listWpPages({ wpUrl, siteId = 1 }) {
  const b = base(wpUrl);
  const all = [];
  for (let page = 1; page <= 5; page++) {
    const { data, totalPages } = await wpFetch(`${b}/wp-json/wp/v2/pages?per_page=100&page=${page}&_fields=id,slug,title,link,modified`);
    all.push(...data);
    if (page >= totalPages) break;
  }
  const local = new Set((await many("SELECT slug FROM pages WHERE site_id = $1", [siteId])).map((r) => r.slug));
  return all.map((p) => ({ id: p.id, slug: p.slug, title: decodeEntities(p.title?.rendered || p.slug), link: p.link, exists: local.has(p.slug) }));
}

/** Imports chosen WordPress pages (for example the legal pages) into the page builder's layout. */
export async function importWpPages({ wpUrl, ids = [], user = "", siteId = 1 }) {
  const b = base(wpUrl);
  const results = [];
  for (const id of ids.slice(0, 30)) {
    const { data: p } = await wpFetch(`${b}/wp-json/wp/v2/pages/${Number(id)}`);
    const slug = p.slug;
    const title = decodeEntities(p.title?.rendered || slug);
    let body = cleanArticleHtml(p.content?.rendered || "");
    if (blobEnabled()) body = await mirrorImagesInHtml(body, hostOf(b), siteId);
    const html = `<section class="page-hero" style="padding-bottom:40px"><div class="wrap"><div class="hero-text"><nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li aria-current="page">${escapeHtml(title)}</li></ol></nav><h1>${escapeHtml(title)}</h1></div></div></section>
<section style="padding-top:8px"><div class="wrap"><div class="legal-content prose">${body}</div></div></section>`;
    const yoast = p.yoast_head_json || {};
    const existing = await one("SELECT id FROM pages WHERE site_id = $2 AND slug = $1", [slug, siteId]);
    if (existing) {
      results.push({ slug, action: "skipped (already exists)" });
      continue;
    }
    await query(
      `INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, updated_by, site_id)
       VALUES ($1,$2,$3,$4,$5,'published','wordpress',$6,$7)`,
      [slug || slugify(title), title, decodeEntities(yoast.title || title), decodeEntities(yoast.description || ""), html, user, siteId]
    );
    results.push({ slug, action: "imported" });
  }
  return { results };
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Imports single WordPress posts or pages by their slug (used by the SEO migration check). */
export async function importBySlug({ wpUrl, slug, user = "", siteId = 1 }) {
  const b = base(wpUrl);
  const s = encodeURIComponent(slug);
  const { data: posts } = await wpFetch(`${b}/wp-json/wp/v2/posts?slug=${s}&_embed=1`);
  if (posts[0]) return { ...(await savePost(posts[0], { user, siteId, host: hostOf(b) })), type: "post" };
  const { data: pages } = await wpFetch(`${b}/wp-json/wp/v2/pages?slug=${s}&_fields=id`);
  if (pages[0]) return { ...(await importWpPages({ wpUrl, ids: [pages[0].id], user, siteId })).results[0], type: "page" };
  return { slug, action: "not found on WordPress" };
}
