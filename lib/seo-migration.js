import { many, one, query } from "./db";
import { DEFAULT_WP } from "./wp";
import { decodeEntities, slugify } from "./text";
import { HttpError } from "./auth";

/**
 * Compares every address in the WordPress sitemaps with this site, so nothing Google has indexed is lost:
 * which addresses are served at the same URL, which are redirected, which are missing, and whether the
 * page title and meta description match the ones Google shows today.
 */

const UA = { "user-agent": "MOF-SEO-Migration/1.0" };

function wpBase(url) {
  const u = String(url || DEFAULT_WP).trim().replace(/\/+$/, "");
  if (!/^https:\/\//.test(u)) throw new HttpError(400, "The WordPress address must start with https://");
  return u;
}

async function text(url) {
  const res = await fetch(url, { headers: UA, redirect: "follow", cache: "no-store" });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.text();
}

const locs = (xml) => [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decodeEntities(m[1]));

function meta(html) {
  const head = String(html).split(/<\/head>/i)[0];
  const title = decodeEntities((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").trim());
  const tag = (name) => {
    const m = head.match(new RegExp(`<meta[^>]+name=["']${name}["'][^>]*>`, "i"))?.[0] || "";
    return decodeEntities(m.match(/content=["']([^"']*)["']/i)?.[1] || "");
  };
  return { title, description: tag("description"), robots: tag("robots") };
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]).catch((e) => ({ error: String(e.message || e) }));
    }
  }));
  return out;
}

/** Reads the WordPress sitemaps (Yoast) and the title + description of every page in them. */
export async function readWordPress(wpUrl) {
  const b = wpBase(wpUrl);
  let maps = [];
  try {
    maps = locs(await text(`${b}/sitemap_index.xml`));
  } catch {
    maps = locs(await text(`${b}/wp-sitemap.xml`));
  }
  const urls = new Set();
  for (const m of maps) {
    for (const u of locs(await text(m).catch(() => ""))) if (!/\.(png|jpe?g|webp|gif|svg|pdf)$/i.test(u)) urls.add(u);
  }
  const list = [...urls];
  const metas = await pool(list, 10, async (u) => meta(await text(u)));
  return list.map((u, i) => {
    const path = new URL(u).pathname;
    return { path: path.endsWith("/") ? path : path + "/", ...metas[i] };
  });
}

/** How this site answers each old address. */
export async function compare(rows, siteId = 1) {
  const [pages, posts, cats, redirects] = await Promise.all([
    many("SELECT id, slug, title, meta_title, meta_description, status FROM pages WHERE site_id = $1", [siteId]),
    many("SELECT id, slug, title, meta_title, meta_description, status FROM posts WHERE site_id = $1", [siteId]),
    many("SELECT DISTINCT c AS name FROM posts, unnest(categories) c WHERE site_id = $1 AND status = 'published'", [siteId]),
    many("SELECT source, destination FROM redirects WHERE site_id = $1", [siteId]),
  ]);
  const page = new Map(pages.map((p) => [p.slug, p]));
  const post = new Map(posts.map((p) => [p.slug, p]));
  const cat = new Set(cats.map((c) => slugify(c.name)));
  const redir = new Map(redirects.map((r) => [r.source.replace(/\/+$/, "") || "/", r.destination]));

  return rows.map((r) => {
    const parts = r.path.split("/").filter(Boolean);
    const seg = parts.length === 1 ? parts[0] : null;
    let kind = "missing", target = "", rec = null, table = "";
    if (!parts.length) { rec = page.get("home"); kind = rec ? "same" : "missing"; table = "pages"; }
    else if (seg && page.get(seg)?.status === "published") { kind = "same"; rec = page.get(seg); table = "pages"; }
    else if (seg && post.get(seg)?.status === "published") { kind = "same"; rec = post.get(seg); table = "posts"; }
    else if (seg === "blog" || seg === "careers") kind = "same";
    else if (parts[0] === "category" && parts.length === 2) {
      if (cat.has(parts[1])) kind = "same";
      else { kind = "redirect"; target = "/blog/"; }
    }
    else if (parts[0] === "author") { kind = "redirect"; target = "/blog/"; }
    else if (redir.has("/" + parts.join("/"))) { kind = "redirect"; target = redir.get("/" + parts.join("/")); }
    const newTitle = rec ? rec.meta_title || rec.title : "";
    const newDesc = rec ? rec.meta_description || "" : "";
    return {
      path: r.path,
      kind,
      target,
      table,
      id: rec?.id || null,
      oldTitle: r.title || "",
      oldDescription: r.description || "",
      newTitle,
      newDescription: newDesc,
      titleMatches: !rec || !r.title || r.title === newTitle,
      descriptionMatches: !rec || !r.description || r.description === newDesc,
      error: r.error || "",
    };
  });
}

export async function audit(wpUrl, wpRows, siteId = 1) {
  const wp = wpRows || (await readWordPress(wpUrl));
  const rows = await compare(wp, siteId);
  const count = (k) => rows.filter((r) => r.kind === k).length;
  return {
    checkedAt: new Date().toISOString(),
    total: rows.length,
    same: count("same"),
    redirect: count("redirect"),
    missing: count("missing"),
    metaDifferent: rows.filter((r) => !r.titleMatches || !r.descriptionMatches).length,
    wpUrl: wpBase(wpUrl),
    wp,
    rows,
  };
}

/** Copies the WordPress title and description (what Google shows today) onto the matching page or post here. */
export async function copyMeta(rows, siteId = 1) {
  let n = 0;
  for (const r of rows) {
    if (!r.id || !r.table || (r.titleMatches && r.descriptionMatches)) continue;
    const t = r.table === "posts" ? "posts" : "pages";
    await query(
      `UPDATE ${t} SET meta_title = CASE WHEN $2 <> '' THEN $2 ELSE meta_title END,
                       meta_description = CASE WHEN $3 <> '' THEN $3 ELSE meta_description END, updated_at = now() WHERE id = $1 AND site_id = $4`,
      [r.id, r.oldTitle, r.oldDescription, siteId]
    );
    n++;
  }
  return n;
}

export async function saveLastAudit(result, siteId = 1) {
  await query(
    `INSERT INTO settings (site_id, key, value, updated_at) VALUES ($2, 'seo_audit', $1, now())
     ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [JSON.stringify(result), siteId]
  );
}

export async function lastAudit(siteId = 1) {
  return (await one("SELECT value FROM settings WHERE site_id = $1 AND key = 'seo_audit'", [siteId]))?.value || null;
}
