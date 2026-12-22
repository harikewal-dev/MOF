import { requireTeam, requireSite, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";
import { clearSiteCache } from "@/lib/site";
import { createSite } from "@/lib/site-admin";
import { makePlan, makeTheme, makePage, fontsHref, utilityPages } from "@/lib/site-builder";
import { setSetting, SETTING_DEFAULTS } from "@/lib/settings";

export const maxDuration = 300;

const cleanBrief = (b = {}) => {
  const s = (v, n) => String(v ?? "").trim().slice(0, n);
  return { name: s(b.name, 120), about: s(b.about, 2000), audience: s(b.audience, 500), services: s(b.services, 1500), location: s(b.location, 200), phone: s(b.phone, 40), email: s(b.email, 120), address: s(b.address, 300), hours: s(b.hours, 300), style: s(b.style, 800), brand: /^#[0-9a-f]{6}$/i.test(b.brand || "") ? b.brand : "", pages: s(b.pages, 400), extra: s(b.extra, 1500) };
};

async function siteFor(id) {
  const site = await one("SELECT * FROM sites WHERE id = $1", [id]);
  if (!site || site.is_default) throw new HttpError(404, "Site not found.");
  return site;
}

/**
 * Website builder steps (MOF team admins):
 *  plan   {brief}                    → plan to review
 *  create {brief, plan, domain?}     → new draft site, returns siteId
 *  theme  {siteId}                   → stylesheet, header and footer saved on the site
 *  page   {siteId, slug}             → one page written and saved (published)
 *  finish {siteId}                   → 404 and thank-you pages, search settings
 *  restyle {instruction}             → a revised design for the current site (Design page), not saved
 */
export const POST = handler(async (request) => {
  const b = await body(request);

  if (b.step === "restyle") {
    const { site } = await requireSite(request, "admin");
    if (site.theme?.mode !== "custom") throw new HttpError(400, "This site uses the Medical Office Force design.");
    const instruction = String(b.instruction || "").trim();
    if (!instruction) throw new HttpError(400, "Describe the change you want.");
    const plan = site.theme.plan || { pages: [], palette: {}, fonts: {} };
    const t = await makeTheme({ brief: site.theme.brief || { name: site.name }, plan, current: { ...site.theme, css: b.css ?? site.theme.css, headerHtml: b.headerHtml ?? site.theme.headerHtml, footerHtml: b.footerHtml ?? site.theme.footerHtml }, instruction });
    return json({ theme: t });
  }

  const user = await requireTeam(request, "admin");
  if (b.step === "plan") {
    const brief = cleanBrief(b.brief);
    if (!brief.name || brief.about.length < 20) throw new HttpError(400, "Add the business name and a few sentences about what they do.");
    return json({ plan: await makePlan(brief) });
  }

  if (b.step === "create") {
    const brief = cleanBrief(b.brief);
    const plan = b.plan;
    if (!brief.name || !Array.isArray(plan?.pages) || !plan.pages.length) throw new HttpError(400, "Make a plan first.");
    const site = await createSite({ name: brief.name, domains: [], start: "blank", brand: plan.palette?.brand, user: user.email });
    // The builder writes every page itself, so the starter pages go.
    await query("DELETE FROM pages WHERE site_id = $1", [site.id]);
    const theme = { ...site.theme, brief, plan, fontsHref: fontsHref(plan.fonts), about: brief.about.slice(0, 1000), builtWithAi: true };
    await query("UPDATE sites SET theme = $2 WHERE id = $1", [site.id, JSON.stringify(theme)]);
    clearSiteCache();
    return json({ siteId: site.id });
  }

  const site = await siteFor(b.siteId);
  const brief = site.theme?.brief;
  const plan = site.theme?.plan;
  if (!brief || !plan) throw new HttpError(400, "This site was not created with the builder.");

  if (b.step === "theme") {
    const t = await makeTheme({ brief, plan });
    await query("UPDATE sites SET theme = theme || $2, updated_at = now() WHERE id = $1", [site.id, JSON.stringify(t)]);
    clearSiteCache();
    return json({ ok: true });
  }

  if (b.step === "page") {
    const page = plan.pages.find((p) => p.slug === b.slug);
    if (!page) throw new HttpError(404, "That page is not in the plan.");
    const out = await makePage({ brief, plan, theme: site.theme, page });
    await query(
      `INSERT INTO pages (site_id, slug, title, meta_title, meta_description, html, status, source, updated_by, ai_content)
       VALUES ($1,$2,$3,$4,$5,$6,'published','ai',$7,true)
       ON CONFLICT (site_id, slug) DO UPDATE SET title = EXCLUDED.title, meta_title = EXCLUDED.meta_title, meta_description = EXCLUDED.meta_description,
         html = EXCLUDED.html, updated_at = now(), updated_by = EXCLUDED.updated_by, ai_content = true`,
      [site.id, page.slug, page.slug === "home" ? brief.name : page.title, out.metaTitle, out.metaDescription, out.html, user.email]
    );
    return json({ ok: true, slug: page.slug });
  }

  if (b.step === "finish") {
    for (const p of utilityPages(brief.name)) {
      await query("INSERT INTO pages (site_id, slug, title, meta_title, html, status, noindex, source, updated_by) VALUES ($1,$2,$3,$4,$5,'published',$6,'template',$7) ON CONFLICT (site_id, slug) DO NOTHING",
        [site.id, p.slug, p.title, `${p.title} | ${brief.name}`, p.html, !!p.noindex, user.email]);
    }
    await setSetting("seo", { ...SETTING_DEFAULTS.seo, siteName: brief.name }, site.id);
    return json({ ok: true });
  }

  throw new HttpError(400, "Unknown step.");
});
