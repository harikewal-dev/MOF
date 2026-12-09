import { many, one, query } from "./db";
import { HttpError } from "./auth";
import { clearSiteCache, normalizeHost } from "./site";
import { slugify } from "./text";
import { SETTING_DEFAULTS } from "./settings";

const HOST = /^(?=.{3,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** "https://www.Example.com/" → "www.example.com"; rejects anything that is not a plain domain name. */
export function cleanDomains(list) {
  const out = [];
  for (const raw of Array.isArray(list) ? list : String(list || "").split(/[\s,]+/)) {
    const d = String(raw || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "");
    if (!d) continue;
    if (!HOST.test(d)) throw new HttpError(400, `"${raw}" is not a domain name. Use something like www.example.com.`);
    if (!out.includes(d)) out.push(d);
  }
  return out.slice(0, 10);
}

/** A domain can belong to one site only, and never to Medical Office Force's own addresses. */
export async function assertDomainsFree(domains, siteId) {
  const mofHost = normalizeHost(new URL(process.env.SITE_URL || "http://localhost").hostname);
  for (const d of domains) {
    if (normalizeHost(d) === mofHost || /\.vercel\.app$/.test(d)) throw new HttpError(400, `${d} is the dashboard's own address and can't be used for another site.`);
    const taken = await one("SELECT name FROM sites WHERE id <> $1 AND EXISTS (SELECT 1 FROM unnest(domains) x WHERE regexp_replace(lower(x), '^www\\.', '') = $2)", [siteId || 0, normalizeHost(d)]);
    if (taken) throw new HttpError(409, `${d} is already used by ${taken.name}.`);
  }
}

const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** A clean starting design for a new site; everything is editable in Design. */
export function starterTheme(name, brand = "#0f766e") {
  return {
    mode: "custom",
    fontsHref: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap",
    css: `:root{--brand:${brand};--ink:#1f2937;--ink-strong:#0f172a;--muted:#5b6474;--line:#e5e7eb;--tint:#f6f8fa;--radius:14px;--max:1160px;--font-body:"Inter",system-ui,sans-serif;--font-head:"Inter",system-ui,sans-serif}
.site-header{position:sticky;top:0;z-index:50;background:#fff;border-bottom:1px solid var(--line)}
.site-header .wrap{display:flex;align-items:center;justify-content:space-between;gap:20px;min-height:72px}
.site-logo{font-weight:800;font-size:1.25rem;color:var(--ink-strong);text-decoration:none}
.site-nav{display:flex;flex-wrap:wrap;gap:22px;align-items:center}
.site-nav a{color:var(--ink);text-decoration:none;font-weight:500}
.site-nav a:hover{color:var(--brand)}
.site-nav .btn{color:#fff}
.hero{padding:96px 0 72px;background:linear-gradient(180deg,var(--tint),#fff)}
.hero h1{max-width:18ch}
.site-footer{margin-top:40px;padding:48px 0;background:var(--ink-strong);color:#cbd5e1;font-size:.95rem}
.site-footer a{color:#fff}
@media (max-width:760px){.site-nav{gap:14px;font-size:.95rem}.site-header .wrap{flex-wrap:wrap;padding-top:10px;padding-bottom:10px}}`,
    headerHtml: `<header class="site-header"><div class="wrap"><a class="site-logo" href="/">${esc(name)}</a>
<nav class="site-nav" aria-label="Main"><a href="/">Home</a><a href="/about/">About</a><a href="/blog/">Blog</a><a class="btn btn-primary" href="/contact/">Contact us</a></nav></div></header>`,
    footerHtml: `<footer class="site-footer"><div class="wrap"><p><strong>${esc(name)}</strong></p><p>© ${new Date().getFullYear()} ${esc(name)}. All rights reserved.</p></div></footer>`,
    headHtml: "",
    bodyEndHtml: "",
    favicon: "",
    about: "",
  };
}

function starterPages(name) {
  const n = esc(name);
  return [
    { slug: "home", title: name, html: `<main id="main"><section class="hero"><div class="wrap"><p class="eyebrow">Welcome</p><h1>${n}</h1><p class="lead">Write one or two sentences that tell visitors what you do and who you help.</p><div class="btn-row"><a class="btn btn-primary" href="/contact/">Contact us</a><a class="btn btn-ghost" href="/about/">About us</a></div></div></section></main>`.replace(/^<main id="main">|<\/main>$/g, "") },
    { slug: "about", title: "About", html: `<section class="page-hero"><div class="wrap"><h1>About ${n}</h1><p class="lead">Tell your story here.</p></div></section>` },
    { slug: "contact", title: "Contact", html: `<section class="page-hero"><div class="wrap"><h1>Contact ${n}</h1><p class="lead">Add your phone number, address and opening hours here.</p></div></section>` },
    { slug: "404", title: "Page not found", noindex: true, html: `<section class="page-hero"><div class="wrap"><h1>Page not found</h1><p class="lead">This page doesn't exist. <a href="/">Go to the home page</a>.</p></div></section>` },
  ];
}

/** Creates a site: a fresh design with starter pages, or a copy of the MOF design and (optionally) its pages. */
export async function createSite({ name, slug, domains = [], start = "blank", brand, user }) {
  const base = slugify(slug || name);
  if (!name || !base) throw new HttpError(400, "Give the site a name.");
  // The short name is internal, so a second "Athens Heart Center" simply becomes athens-heart-center-2.
  let s = base, n = 2;
  while (await one("SELECT 1 FROM sites WHERE slug = $1", [s])) s = `${base}-${n++}`;
  const d = cleanDomains(domains);
  await assertDomainsFree(d, 0);
  const theme = start === "blank" ? starterTheme(name, /^#[0-9a-f]{6}$/i.test(brand || "") ? brand : undefined) : { mode: "mof" };
  const site = await one("INSERT INTO sites (slug, name, domains, status, theme) VALUES ($1,$2,$3,'draft',$4) RETURNING *", [s, String(name).slice(0, 120), d, JSON.stringify(theme)]);
  if (start === "blank") {
    for (const p of starterPages(name)) {
      await query("INSERT INTO pages (site_id, slug, title, meta_title, html, status, noindex, source, updated_by) VALUES ($1,$2,$3,$4,$5,'published',$6,'template',$7)",
        [site.id, p.slug, p.title, p.slug === "home" ? name : `${p.title} | ${name}`, p.html, !!p.noindex, user || ""]);
    }
  } else {
    // Same look as MOF: copy the menu and footer; with "copy-pages" also every page, ready to rewrite.
    const nav = (await one("SELECT value FROM settings WHERE site_id = 1 AND key = 'navigation'"))?.value || SETTING_DEFAULTS.navigation;
    await query("INSERT INTO settings (site_id, key, value) VALUES ($1, 'navigation', $2)", [site.id, JSON.stringify(nav)]);
    if (start === "copy-pages") {
      await query(`INSERT INTO pages (site_id, slug, title, meta_title, meta_description, html, status, noindex, source, updated_by)
                   SELECT $1, slug, title, meta_title, meta_description, html, 'draft', noindex, 'copy', $2 FROM pages WHERE site_id = 1`, [site.id, user || ""]);
      await query("UPDATE pages SET status = 'published' WHERE site_id = $1 AND slug IN ('home','404')", [site.id]);
    } else {
      for (const p of starterPages(name).filter((x) => ["home", "404"].includes(x.slug))) {
        await query("INSERT INTO pages (site_id, slug, title, meta_title, html, status, noindex, source, updated_by) VALUES ($1,$2,$3,$4,$5,'published',$6,'template',$7)",
          [site.id, p.slug, p.title, name, `<section class="page-hero"><div class="wrap"><h1>${esc(name)}</h1><p class="lead">Write your opening paragraph here.</p></div></section>`, !!p.noindex, user || ""]);
      }
    }
  }
  await query("INSERT INTO settings (site_id, key, value) VALUES ($1, 'seo', $2) ON CONFLICT (site_id, key) DO NOTHING", [site.id, JSON.stringify({ ...SETTING_DEFAULTS.seo, siteName: name })]);
  clearSiteCache();
  return site;
}

export async function listSitesWithStats() {
  return many(
    `SELECT s.id, s.slug, s.name, s.domains, s.status, s.is_default, s.created_at, s.updated_at,
       jsonb_build_object('mode', s.theme->>'mode', 'about', s.theme->>'about', 'domainCheck', s.theme->'domainCheck') AS theme,
       (SELECT count(*)::int FROM pages p WHERE p.site_id = s.id) AS pages,
       (SELECT count(*)::int FROM posts p WHERE p.site_id = s.id AND p.status = 'published') AS posts,
       (SELECT count(*)::int FROM leads l WHERE l.site_id = s.id AND l.created_at > now() - interval '30 days') AS leads30,
       (SELECT count(*)::int FROM users u WHERE u.site_ids @> ARRAY[s.id]) AS client_logins
     FROM sites s ORDER BY s.is_default DESC, s.status = 'archived', s.name`
  );
}
