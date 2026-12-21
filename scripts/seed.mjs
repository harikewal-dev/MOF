// Idempotent: only inserts what is missing, never overwrites edits made in the dashboard.
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import bcrypt from "bcryptjs";

if (!process.env.DATABASE_URL) {
  console.log("[seed] DATABASE_URL not set, skipping.");
  process.exit(0);
}
const root = process.cwd();
import { sslConfig } from "./pg-ssl.mjs";
import { takeLock, releaseLock } from "./pg-lock.mjs";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: sslConfig() });
await db.connect();
await takeLock(db, "seed");

const pages = JSON.parse(fs.readFileSync(path.join(root, "content", "pages.json"), "utf8"));
const extra = [
  { slug: "privacy-policy", title: "Privacy Policy: How We Handle Your Information", meta_description: "How Medical Office Force collects, uses, discloses and protects personal data from users of its website.", file: "privacy-policy.html" },
  { slug: "developer-api", title: "Developer API Documentation | Medical Office Force", meta_description: "Medical Office Force Standardized API for Patient and Population Services: FHIR R4, SMART App Launch v2, US Core and Bulk Data.", file: "developer-api.html" },
  { slug: "thank-you", title: "Thank You | Medical Office Force", meta_description: "Your request has been received.", file: "thank-you.html", noindex: true },
];
for (const e of extra) pages.push({ ...e, html: fs.readFileSync(path.join(root, "content", "extra", e.file), "utf8") });

let added = 0;
for (const p of pages) {
  const r = await db.query(
    `INSERT INTO pages (slug, title, meta_title, meta_description, html, status, noindex, source)
     VALUES ($1,$2,$2,$3,$4,'published',$5,'template') ON CONFLICT (site_id, slug) DO NOTHING`,
    [p.slug, p.title, p.meta_description || "", p.html, !!p.noindex]
  );
  added += r.rowCount;
}
console.log(`[seed] pages: ${added} added, ${pages.length - added} already present.`);

// Homepage redesign (December 2026). HOME_VERSION goes up each time content/home-v2.html changes in a way
// that should reach sites already running; it is applied once per version. The page that was there before
// is kept in its history, so it can be restored from the dashboard.
{
  const HOME_VERSION = 16;
  const v2Done = (await db.query("SELECT 1 FROM settings WHERE site_id = 1 AND key = 'home_v2'")).rowCount;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'home_version'")).rows[0]?.value;
  const current = stored?.v || (v2Done ? 2 : 0);
  if (current < HOME_VERSION) {
    const html = fs.readFileSync(path.join(root, "content", "home-v2.html"), "utf8");
    const homeSeed = pages.find((p) => p.slug === "home");
    const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = 'home'")).rows[0];
    if (row && row.html !== html) {
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `Homepage before redesign version ${HOME_VERSION}`]
      );
      await db.query("UPDATE pages SET html = $2, meta_description = $3, updated_at = now() WHERE id = $1", [row.id, html, homeSeed.meta_description]);
      console.log(`[seed] homepage updated to design version ${HOME_VERSION} (previous version kept in its history).`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('home_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: HOME_VERSION, at: new Date().toISOString() })]
    );
  }
}

// AI receptionist page, draft copy (/ai-voice-agent-for-healthcare-copy/): same versioned update as the homepage.
// Only the draft copy is touched; its draft status and noindex stay as they are, the old version goes to its history.
{
  const AI_COPY_VERSION = 6;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'ai_copy_version'")).rows[0]?.value;
  if ((stored?.v || 0) < AI_COPY_VERSION) {
    const html = fs.readFileSync(path.join(root, "content", "ai-voice-v2.html"), "utf8");
    const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = 'ai-voice-agent-for-healthcare-copy'")).rows[0];
    if (row && row.html !== html) {
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `AI receptionist copy before design version ${AI_COPY_VERSION}`]
      );
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]);
      console.log(`[seed] AI receptionist copy updated to design version ${AI_COPY_VERSION} (previous version kept in its history).`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('ai_copy_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: AI_COPY_VERSION, at: new Date().toISOString() })]
    );
  }
}

// RCM page, draft copy (/revenue-cycle-management-copy/): created as a hidden draft the first time, then the same
// versioned update as above. The live /revenue-cycle-management/ page is never touched here.
{
  const RCM_COPY_VERSION = 5;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'rcm_copy_version'")).rows[0]?.value;
  if ((stored?.v || 0) < RCM_COPY_VERSION) {
    const html = fs.readFileSync(path.join(root, "content", "rcm-v2.html"), "utf8");
    const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = 'revenue-cycle-management-copy'")).rows[0];
    if (!row) {
      const live = (await db.query("SELECT meta_title, meta_description FROM pages WHERE site_id = 1 AND slug = 'revenue-cycle-management'")).rows[0] || {};
      await db.query(
        "INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, noindex) VALUES ('revenue-cycle-management-copy', 'Revenue Cycle Management (working copy)', $1, $2, $3, 'draft', 'manual', true)",
        [live.meta_title || "Medical Billing & Revenue Cycle Management | Medical Office Force", live.meta_description || "", html]
      );
      console.log("[seed] RCM working copy created as a hidden draft.");
    } else if (row.html !== html) {
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `RCM copy before design version ${RCM_COPY_VERSION}`]
      );
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]);
      console.log(`[seed] RCM working copy updated to design version ${RCM_COPY_VERSION}.`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('rcm_copy_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: RCM_COPY_VERSION, at: new Date().toISOString() })]
    );
  }
}

// Practice growth page, draft copy (/digital-marketing-solutions-copy/): created as a hidden draft the first time, then the same
// versioned update as above. The live /digital-marketing-solutions/ page is never touched here.
{
  const GROWTH_COPY_VERSION = 3;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'growth_copy_version'")).rows[0]?.value;
  if ((stored?.v || 0) < GROWTH_COPY_VERSION) {
    const html = fs.readFileSync(path.join(root, "content", "growth-v2.html"), "utf8");
    const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = 'digital-marketing-solutions-copy'")).rows[0];
    if (!row) {
      const live = (await db.query("SELECT meta_title, meta_description FROM pages WHERE site_id = 1 AND slug = 'digital-marketing-solutions'")).rows[0] || {};
      await db.query(
        "INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, noindex) VALUES ('digital-marketing-solutions-copy', 'Practice Growth (working copy)', $1, $2, $3, 'draft', 'manual', true)",
        [live.meta_title || "Practice Website, Online Booking & Google Reviews | Medical Office Force", live.meta_description || "", html]
      );
      console.log("[seed] Practice growth working copy created as a hidden draft.");
    } else if (row.html !== html) {
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `Practice growth copy before design version ${GROWTH_COPY_VERSION}`]
      );
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]);
      console.log(`[seed] Practice growth working copy updated to design version ${GROWTH_COPY_VERSION}.`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('growth_copy_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: GROWTH_COPY_VERSION, at: new Date().toISOString() })]
    );
  }
}

// Virtual assistant page, draft copy (/virtual-staffing-solutions-copy/): created as a hidden draft the first time, then the same
// versioned update as above. The live /virtual-staffing-solutions/ page is never touched here.
{
  const VA_COPY_VERSION = 1;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'va_copy_version'")).rows[0]?.value;
  if ((stored?.v || 0) < VA_COPY_VERSION) {
    const html = fs.readFileSync(path.join(root, "content", "va-v2.html"), "utf8");
    const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = 'virtual-staffing-solutions-copy'")).rows[0];
    if (!row) {
      const live = (await db.query("SELECT meta_title, meta_description FROM pages WHERE site_id = 1 AND slug = 'virtual-staffing-solutions'")).rows[0] || {};
      await db.query(
        "INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source, noindex) VALUES ('virtual-staffing-solutions-copy', 'Virtual Assistants (working copy)', $1, $2, $3, 'draft', 'manual', true)",
        [live.meta_title || "Virtual Medical Assistants for Your Front Office | Medical Office Force", live.meta_description || "", html]
      );
      console.log("[seed] Virtual assistant working copy created as a hidden draft.");
    } else if (row.html !== html) {
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `Virtual assistant copy before design version ${VA_COPY_VERSION}`]
      );
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]);
      console.log(`[seed] Virtual assistant working copy updated to design version ${VA_COPY_VERSION}.`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('va_copy_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: VA_COPY_VERSION, at: new Date().toISOString() })]
    );
  }
}

// Go-live of the redesigned service pages (Dr. Agrawal's reference pages, in the site theme).
// The live pages take the same content as their working copies; the old content is kept in page history.
// The new full-service page /practice-management/ is created, and added to the Services menu and the footer.
{
  const LIVE_SERVICES_VERSION = 4;
  const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'live_services_version'")).rows[0]?.value;
  if ((stored?.v || 0) < LIVE_SERVICES_VERSION) {
    const LIVE = [
      ["ai-voice-agent-for-healthcare", "ai-voice-v2.html"],
      ["revenue-cycle-management", "rcm-v2.html"],
      ["digital-marketing-solutions", "growth-v2.html"],
      ["virtual-staffing-solutions", "va-v2.html"],
      ["pricing", "pricing-v2.html"],
      ["chronic-care-management", "ccm-v2.html"],
    ];
    for (const [slug, file] of LIVE) {
      const html = fs.readFileSync(path.join(root, "content", file), "utf8");
      const row = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = $1", [slug])).rows[0];
      if (!row) { console.log(`[seed] live page ${slug} not found, skipped.`); continue; }
      if (row.html === html) continue;
      await db.query(
        "INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [row.id, row.title, row.meta_title, row.meta_description, row.html, `Before the redesign went live (version ${LIVE_SERVICES_VERSION})`]
      );
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]);
      console.log(`[seed] /${slug}/ now shows the redesigned page.`);
    }
    const pmHtml = fs.readFileSync(path.join(root, "content", "pm-v2.html"), "utf8");
    const pm = (await db.query("SELECT id, html FROM pages WHERE site_id = 1 AND slug = 'practice-management'")).rows[0];
    if (!pm) {
      await db.query(
        "INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source) VALUES ('practice-management', 'Full Practice Management', $1, $2, $3, 'published', 'manual')",
        ["Full-Service Practice Management for Independent Practices | Medical Office Force",
          "One partner for billing, old AR, a new AI-assisted EMR, the AI receptionist, online booking and your website. Billing starts in 7 days. From $2,000 a month.", pmHtml]
      );
      console.log("[seed] /practice-management/ created and published.");
    } else if (pm.html !== pmHtml) {
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [pm.id, pmHtml]);
    }
    // Menu: a "Practice Management" group first in Services, and a footer link.
    const nav = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'navigation'")).rows[0]?.value;
    if (nav && !nav.pmAdded) {
      const next = JSON.parse(JSON.stringify(nav));
      const ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01"/></svg>';
      const group = { title: "Practice Management", href: "/practice-management", icon: ICON, links: [{ label: "Full Practice Management", href: "/practice-management" }] };
      let added = false;
      (function walk(x) {
        if (added || !x || typeof x !== "object") return;
        if (Array.isArray(x)) {
          const i = x.findIndex((g) => g && g.title === "Virtual Staffing" && Array.isArray(g.links));
          if (i >= 0) { x.splice(0, 0, group); added = true; return; }
          x.forEach(walk); return;
        }
        Object.values(x).forEach(walk);
      })(next.header);
      let footerAdded = false;
      (function walk(x) {
        if (footerAdded || !x || typeof x !== "object") return;
        if (Array.isArray(x)) { x.forEach(walk); return; }
        if (x.title === "Staffing & Marketing" && Array.isArray(x.links)) { x.links.unshift({ label: "Full Practice Management", href: "/practice-management" }); footerAdded = true; return; }
        Object.values(x).forEach(walk);
      })(next.footer);
      next.pmAdded = true;
      await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE site_id = 1 AND key = 'navigation'", [JSON.stringify(next)]);
      console.log(`[seed] menu: practice management added (services menu ${added ? "yes" : "not found"}, footer ${footerAdded ? "yes" : "not found"}).`);
    }
    await db.query(
      "INSERT INTO settings (key, value) VALUES ('live_services_version', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value",
      [JSON.stringify({ v: LIVE_SERVICES_VERSION, at: new Date().toISOString() })]
    );
  }
}

// Older pages: the retired billing plan names and prices (Standard / Velocity / Complete Enterprise AI, 4.5% to 7.5%)
// are replaced with the current packages (Basic 2.5%, Enhanced 4%, Comprehensive 6%), matching what each package includes.
{
  const row = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'old_plans_fixed'")).rows[0]?.value;
  if (!row?.v) {
    const OPTS = [
      ['<option value="standard">Standard AI, 4.5% of collections</option>', '<option value="basic">Basic, 2.5% of collections</option>'],
      ['<option value="velocity">Velocity AI, 6.0% of collections</option>', '<option value="enhanced">Enhanced, 4% of collections</option>'],
      ['<option value="enterprise">Complete Enterprise AI, 7.5% of collections</option>', '<option value="comprehensive">Comprehensive, 6% of collections</option>'],
      ["Billing plan you're curious about (revenue cycle only)", "Billing package you're curious about (medical billing only)"],
    ];
    const FIX = {
      "contact-us": OPTS,
      "request-a-demo": OPTS,
      "denial-management": [['The autonomous denial prevention engine is included in <a href="/pricing#enterprise">Complete Enterprise AI</a>. Denial follow-up is part of every plan.', 'Denial handling, payer follow-up and first-level appeals are part of every billing package, from <a href="/pricing#billing">2.5% of collections</a>.']],
      "prior-authorization": [
        ['Predictive prior authorization is included in our <a href="/pricing#enterprise">Complete Enterprise AI</a> plan.', 'Prior authorizations are part of our <a href="/pricing#billing">Enhanced and Comprehensive</a> billing packages.'],
        ["<summary>Is prior authorization included in every plan?</summary>", "<summary>Which billing packages include prior authorization?</summary>"],
        ['Predictive AI prior authorization is part of the Complete Enterprise AI plan (7.5% of collections). <a href="/pricing">Compare plans</a>.', 'Prior authorizations and referrals are part of the Enhanced (4% of collections) and Comprehensive (6%) billing packages. <a href="/pricing">Compare packages</a>.'],
      ],
      "patient-cost-estimates": [
        ['The out-of-pocket estimator is included in the <a href="/pricing#velocity">Velocity AI</a> and <a href="/pricing#enterprise">Complete Enterprise AI</a> plans.', 'Daily eligibility and benefits checks, which estimates are built on, are part of our <a href="/pricing#billing">Enhanced and Comprehensive</a> billing packages.'],
        ["<summary>Which plans include the estimator?</summary>", "<summary>Which billing packages include benefits checks?</summary>"],
        ['Velocity AI (6.0%) and Complete Enterprise AI (7.5%). <a href="/pricing">See pricing</a>.', 'Enhanced (4% of collections) and Comprehensive (6%). <a href="/pricing">See pricing</a>.'],
      ],
      "rcm-glossary": [["Lower is better; our Velocity AI plan targets collecting most charges within 30 days.", "Lower is better; we report it to you every month, and the goal for most practices is under 40 days."]],
      "patient-collection-solutions-improve-healthcare-revenue-recovery": [["Our Velocity AI plan targets collecting the bulk of each month's charges within 30 days.", "We report days to get paid every month; the goal for most practices is under 40 days."]],
      faq: [
        ["Billing costs 4.5%–7.5% of net collections; the AI receptionist is $250 a month plus usage.", "Billing costs 2.5% to 6% of collections; the AI receptionist is from $250 a month plus usage."],
        ['A percentage of net collections: 4.5% (Standard AI), 6.0% (Velocity AI) or 7.5% (Complete Enterprise AI). <a href="/pricing">See pricing</a>.', 'A percentage of what we collect: 2.5% (Basic), 4% (Enhanced) or 6% (Comprehensive), with no setup fee and no monthly minimum. <a href="/pricing">See all prices</a>.'],
        ['High-volume primary care often starts with Standard AI; multi-specialty and medium practices usually choose Velocity AI; practices with many authorizations or high denials choose Complete Enterprise AI. Try the <a href="/revenue-cycle-management#calculator">calculator</a>.', 'Basic suits practices whose front desk already handles insurance checks and statements. Enhanced adds daily insurance checks, prior authorizations and patient payment posting. Comprehensive adds patient statements and collections, with clearinghouse and software fees covered. Try the <a href="/revenue-cycle-management/#calc">calculator</a>.'],
        ["Our Velocity AI and Complete Enterprise AI plans target collecting the bulk of each month's charges within 30 days; Standard AI targets 45 days.", "We follow up on every unpaid claim and report days to get paid every month; the goal for most practices is under 40 days."],
      ],
    };
    for (const [slug, pairs] of Object.entries(FIX)) {
      const page = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = $1", [slug])).rows[0];
      if (!page) continue;
      let html = page.html, n = 0;
      for (const [a, b] of pairs) if (html.includes(a)) { html = html.split(a).join(b); n++; }
      if (!n) continue;
      await db.query("INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [page.id, page.title, page.meta_title, page.meta_description, page.html, "Before retired billing plan names were updated"]);
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [page.id, html]);
      console.log(`[seed] /${slug}/: ${n} of ${pairs.length} old plan mentions updated.`);
    }
    await db.query("INSERT INTO settings (key, value) VALUES ('old_plans_fixed', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ v: 1, at: new Date().toISOString() })]);
  }
}

// Legal pages the footer links to: created once if they do not exist (never overwritten, so edits made in the dashboard stay).
{
  const LEGAL = JSON.parse(fs.readFileSync(path.join(root, "content", "legal-pages.json"), "utf8"));
  for (const [slug, p] of Object.entries(LEGAL)) {
    const exists = (await db.query("SELECT 1 FROM pages WHERE site_id = 1 AND slug = $1", [slug])).rows[0];
    if (exists) continue;
    await db.query("INSERT INTO pages (slug, title, meta_title, meta_description, html, status, source) VALUES ($1,$2,$3,$4,$5,'published','manual')", [slug, p.title, p.meta_title, p.meta_description, p.html]);
    console.log(`[seed] legal page /${slug}/ created.`);
  }
}

// The old AI-first homepage draft (/home-copy/) duplicates the live homepage: keep it hidden (draft, not indexed).
{
  const done = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'home_copy_hidden'")).rows[0]?.value;
  if (!done?.v) {
    const r = await db.query("UPDATE pages SET status = 'draft', noindex = true, updated_at = now() WHERE site_id = 1 AND slug = 'home-copy' AND (status <> 'draft' OR noindex = false)");
    if (r.rowCount) console.log("[seed] /home-copy/ set back to a hidden draft.");
    await db.query("INSERT INTO settings (key, value) VALUES ('home_copy_hidden', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ v: 1, at: new Date().toISOString() })]);
  }
}

// Second pass for the retired billing plan names: production wording differed slightly (Velocity AI 5.0% vs 6.0%,
// links with or without a trailing slash), so these use patterns rather than exact text.
{
  const done = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'old_plans_fixed_2'")).rows[0]?.value;
  if (!done?.v) {
    const RULES = [
      [/<option value="standard">Standard AI, 4\.5% of collections<\/option>/g, '<option value="basic">Basic, 2.5% of collections</option>'],
      [/<option value="velocity">Velocity AI, \d\.\d% of collections<\/option>/g, '<option value="enhanced">Enhanced, 4% of collections</option>'],
      [/<option value="enterprise">Complete Enterprise AI, 7\.5% of collections<\/option>/g, '<option value="comprehensive">Comprehensive, 6% of collections</option>'],
      [/Billing plan you('|&#39;|’)re curious about \(revenue cycle only\)/g, "Billing package you're curious about (medical billing only)"],
      [/A percentage of net collections: 4\.5% \(Standard AI\), \d\.\d% \(Velocity AI\) or 7\.5% \(Complete Enterprise AI\)\. <a href="\/pricing\/?">See pricing<\/a>\./g, 'A percentage of what we collect: 2.5% (Basic), 4% (Enhanced) or 6% (Comprehensive), with no setup fee and no monthly minimum. <a href="/pricing/">See all prices</a>.'],
      [/Velocity AI \(\d\.\d%\) and Complete Enterprise AI \(7\.5%\)\. <a href="\/pricing\/?">See pricing<\/a>\./g, 'Enhanced (4% of collections) and Comprehensive (6%). <a href="/pricing/">See pricing</a>.'],
      [/Billing costs 4\.5%[–-]7\.5% of net collections;/g, "Billing costs 2.5% to 6% of collections;"],
    ];
    const pages = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND status = 'published' AND html ~ '(Standard|Velocity|Enterprise) AI|4\\.5%'")).rows;
    for (const page of pages) {
      let html = page.html, n = 0;
      for (const [re, to] of RULES) html = html.replace(re, () => { n++; return to; });
      if (!n) continue;
      await db.query("INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')",
        [page.id, page.title, page.meta_title, page.meta_description, page.html, "Before retired billing plan names were updated (second pass)"]);
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [page.id, html]);
      console.log(`[seed] /${page.slug}/: ${n} more old plan mentions updated.`);
    }
    const left = (await db.query("SELECT slug FROM pages WHERE site_id = 1 AND status = 'published' AND html ~ '(Standard|Velocity|Enterprise) AI'")).rows.map((r) => r.slug);
    if (left.length) console.log("[seed] old plan names still on:", left.join(", "));
    await db.query("INSERT INTO settings (key, value) VALUES ('old_plans_fixed_2', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ v: 1, at: new Date().toISOString() })]);
  }
}

// Services menu, second layout: the five core solutions first (same order as the homepage), then the rest.
// Groups that only repeated their own heading get useful shortcuts into the page instead.
{
  const nav = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'navigation'")).rows[0]?.value;
  const mega = nav?.header?.items?.find((i) => i.type === "mega");
  if (nav && mega && !nav.servicesMenuV2) {
    const by = (t) => mega.columns.find((c) => c.title === t);
    const icon = (t) => by(t)?.icon || "";
    const old = { rcm: by("Revenue Cycle Management"), ai: by("AI Receptionist"), care: by("Care Management & Monitoring"), it: by("Healthcare IT") };
    if (old.rcm && old.ai && old.care && old.it) {
      const rename = (links, from, to) => links.map((l) => (l.label === from ? { ...l, label: to } : l));
      mega.columns = [
        { title: "Practice Management", href: "/practice-management", icon: icon("Practice Management"), links: [
          { label: "Full practice management", href: "/practice-management" },
          { label: "Your first 90 days", href: "/practice-management#plan90" },
          { label: "Fee calculator", href: "/practice-management#calc" },
        ] },
        { ...old.rcm, title: "Medical Billing (RCM)", links: rename(old.rcm.links, "AI Revenue Cycle Management", "Medical billing overview") },
        { ...old.ai, links: rename(old.ai.links, "AI Receptionist", "AI receptionist overview") },
        { title: "Practice Growth", href: "/digital-marketing-solutions", icon: icon("Digital Marketing"), links: [
          { label: "Website and Google reviews", href: "/digital-marketing-solutions" },
          { label: "Try online booking", href: "/digital-marketing-solutions#demo" },
          { label: "Free visibility check", href: "/digital-marketing-solutions#book" },
        ] },
        { title: "Virtual Assistants", href: "/virtual-staffing-solutions", icon: icon("Virtual Staffing"), links: [
          { label: "Virtual medical assistants", href: "/virtual-staffing-solutions" },
          { label: "What they handle", href: "/virtual-staffing-solutions#tasks" },
          { label: "Cost calculator", href: "/virtual-staffing-solutions#calc" },
        ] },
        old.care,
        { ...old.it, links: rename(old.it.links, "Healthcare IT", "Healthcare IT overview") },
      ];
      nav.servicesMenuV2 = true;
      await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE site_id = 1 AND key = 'navigation'", [JSON.stringify(nav)]);
      console.log("[seed] services menu reorganised: five core solutions first.");
    } else console.log("[seed] services menu: expected groups not found, left as it is.");
  }
}

// Remaining service pages: a short, page-specific block under the hero (the doctor's problem, three outcomes and a free,
// specific reason to book). Layout of the page is unchanged; the old html is kept in page history.
{
  const done = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'service_hooks'")).rows[0]?.value;
  if (!done?.v) {
    const HOOKS = JSON.parse(fs.readFileSync(path.join(root, "content", "service-hooks.json"), "utf8"));
    const e = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    for (const [slug, [q, outs, offer]] of Object.entries(HOOKS)) {
      const page = (await db.query("SELECT * FROM pages WHERE site_id = 1 AND slug = $1 AND status = 'published'", [slug])).rows[0];
      if (!page || page.html.includes('class="svc-hook"')) continue;
      const i = page.html.indexOf("</section>");
      if (i < 0) continue;
      const block = `\n<section class="svc-hook"><div class="wrap"><div class="svc-hook-in"><div class="svc-hook-q"><span class="svc-hook-k">What this means for your practice</span><h2>${e(q)}</h2></div><ul>${outs.map((o) => `<li><span class="svc-hook-tick" aria-hidden="true">✓</span>${e(o)}</li>`).join("")}</ul><div class="svc-hook-cta"><p>${e(offer)}</p><a class="btn btn-primary" href="/request-a-demo/">Book my free review</a><a class="svc-hook-call" href="tel:+1-877-581-8810">or call 877-581-8810</a></div></div></div></section>`;
      const html = page.html.slice(0, i + 10) + block + page.html.slice(i + 10);
      await db.query("INSERT INTO page_versions (page_id, title, meta_title, meta_description, html, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,'system')", [page.id, page.title, page.meta_title, page.meta_description, page.html, "Before the 'what this means for your practice' block"]);
      await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [page.id, html]);
      console.log(`[seed] /${slug}/: practice block added.`);
    }
    await db.query("INSERT INTO settings (key, value) VALUES ('service_hooks', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ v: 1, at: new Date().toISOString() })]);
  }
}

// Old WordPress addresses that have no page of their own here. Everything else keeps its exact WordPress URL.
const redirects = [
  ["/book-demo", "/request-a-demo/"],
  ["/patient-collections", "/patient-collection-solutions-improve-healthcare-revenue-recovery/"],
  ["/patient-collection-solutions", "/patient-collection-solutions-improve-healthcare-revenue-recovery/"],
  ["/ai-receptionist-pilot-program", "/30-day-bespoke-ai-receptionist-pilot-program/"],
  ["/30-day-bespoke-pilot-program-for-ai-receptionist", "/30-day-bespoke-ai-receptionist-pilot-program/"],
  ["/technology-solutions", "/our-services/"],
  ["/aws", "/healthcare-it/"],
  ["/lena-ai-voice-receptionist", "/ai-voice-agent-for-healthcare/"],
];
let r = 0;
for (const [s, d] of redirects) r += (await db.query("INSERT INTO redirects (source, destination) VALUES ($1,$2) ON CONFLICT (site_id, source) DO NOTHING", [s, d])).rowCount;
console.log(`[seed] redirects: ${r} added.`);

// Tracking codes and verification tags copied from the WordPress site (filled once, only where empty).
const LIVE_TRACKING = {
  gtmId: "GTM-P89W89LC",
  ga4Id: "G-HTMY53C3S8",
  googleAdsId: "AW-482097239",
  clarityId: "wnc7u3vybr",
  cookieyesSrc: "https://cdn-cookieyes.com/client_data/1823c92bd8f15c9a8786d8a857e47d58/script.js",
  googleVerification: "nWnx7VP9CHIGvfUHEulipz6OubVJd_3aQL99uLk4Qp4",
  bingVerification: "BE9C8029DB278B049DEA6D8EDE59FAAB",
  facebookVerification: "hngud60lqqy77e6nxi4f4l8v46qoqu",
  ahrefsVerification: "49e7c7eb6ac7cb8c84d78280ed935b1d43520a70aed5010a6302223f41193786",
  bodyHtml: `<script src="https://unpkg.com/@vapi-ai/client-sdk-react/dist/embed/widget.umd.js" async></script>
<vapi-widget position="bottom-left" public-key="f1ca3f90-d99f-4a18-82e5-fded027e73ca" assistant-id="7ecd3790-7e56-46a1-9b61-fab5797ec906" mode="voice" theme='{"primaryColor":"#2563eb", "font":"Poppins"}' main-label="Talk to MOF AI" empty-voice-message="Medical Office Force is a digital health services provider specializing in Remote Patient Monitoring, Chronic Care Management, AI Reception and Revenue Cycle Management."></vapi-widget>`,
};
{
  const row = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'tracking'")).rows[0];
  const cur = row?.value || {};
  if (!cur.wpImported) {
    const next = { ...cur, wpImported: true };
    for (const [k, v] of Object.entries(LIVE_TRACKING)) if (!cur[k]) next[k] = v;
    await db.query("INSERT INTO settings (key, value) VALUES ('tracking', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [JSON.stringify(next)]);
    console.log("[seed] tracking codes from the WordPress site filled in.");
  }
  // The "Talk to MOF AI" widget moves to the bottom-left, so it does not cover the Daisy widget (bottom-right).
  const now = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'tracking'")).rows[0]?.value || {};
  if (!now.vapiMovedLeft && /<vapi-widget(?![^>]*\sposition=)/.test(now.bodyHtml || "")) {
    const bodyHtml = now.bodyHtml.replace(/<vapi-widget(?![^>]*\sposition=)/, '<vapi-widget position="bottom-left"');
    await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE site_id = 1 AND key = 'tracking'", [JSON.stringify({ ...now, bodyHtml, vapiMovedLeft: true })]);
  }
}

// The floating "Book a Live Demo" button (desktop, under Talk to Daisy) is removed; an empty link hides it.
{
  const row = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'navigation'")).rows[0];
  if (row?.value && !row.value.floatingRemoved) {
    const next = { ...row.value, floating: { ...(row.value.floating || {}), href: "" }, floatingRemoved: true };
    await db.query("UPDATE settings SET value = $1, updated_at = now() WHERE site_id = 1 AND key = 'navigation'", [JSON.stringify(next)]);
    console.log("[seed] floating Book a Live Demo button removed.");
  }
}

// Testimonials & case studies: add the section to key pages once, and keep copies of the testimonial photos.
const PROOF_PAGES = {
  home: "", "about-us": "", "our-services": "", "request-a-demo": "rcm", pricing: "rcm",
  "revenue-cycle-management": "rcm", "denial-management": "rcm", "patient-collection-solutions-improve-healthcare-revenue-recovery": "rcm",
  "provider-credentialing-enrollment-solutions": "rcm", "ai-eligibility-verification": "rcm", "prior-authorization": "rcm", "switch-billing-company": "rcm",
  "chronic-care-management": "care", "remote-patient-monitoring": "care", "remote-therapeutic-monitoring": "care", "independent-practices": "care",
};
function insertProof(html, focus) {
  if (/data-block="mof-proof"/.test(html)) return html;
  const marker = `<section data-block="mof-proof"${focus ? ` data-focus="${focus}"` : ""}></section>`;
  for (const re of [/<section id="faq"/, /<section[^>]*data-block="mof-why"/, /<section class="related"/]) {
    const m = html.match(re);
    if (m) return html.slice(0, m.index) + marker + html.slice(m.index);
  }
  return html + marker;
}
{
  const flag = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'proof_setup'")).rows[0]?.value;
  if (!flag?.pages) {
    let n = 0;
    for (const [slug, focus] of Object.entries(PROOF_PAGES)) {
      const row = (await db.query("SELECT id, html FROM pages WHERE site_id = 1 AND slug = $1", [slug])).rows[0];
      if (!row) continue;
      const html = insertProof(row.html, focus);
      if (html !== row.html) { await db.query("UPDATE pages SET html = $2, updated_at = now() WHERE id = $1", [row.id, html]); n++; }
    }
    await db.query("INSERT INTO settings (key, value) VALUES ('proof_setup', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value", [JSON.stringify({ ...(flag || {}), pages: true })]);
    console.log(`[seed] testimonials section added to ${n} pages.`);
  }
  // Copy testimonial photos into this site's storage (the WordPress and LinkedIn copies will disappear).
  const { storageEnabled, uploadBuffer, isOwnFileUrl } = await import("../lib/storage.js");
  if (!flag?.photos && storageEnabled()) {
    const stored = (await db.query("SELECT value FROM settings WHERE site_id = 1 AND key = 'proof'")).rows[0]?.value;
    const proof = stored || JSON.parse(await (await import("node:fs/promises")).readFile(new URL("../content/proof.json", import.meta.url), "utf8"));
    if (proof?.testimonials) {
      for (const t of proof.testimonials) {
        if (!t.photo || isOwnFileUrl(t.photo)) continue;
        try {
          const res = await fetch(t.photo);
          if (!res.ok) continue;
          const type = res.headers.get("content-type") || "image/jpeg";
          const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
          const name = t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
          const url = await uploadBuffer(`testimonials/${name}.${ext}`, Buffer.from(await res.arrayBuffer()), type);
          await db.query("INSERT INTO media (url, filename, title, content_type) VALUES ($1, $2, $3, $4)", [url, `${name}.${ext}`, `Testimonial photo: ${t.name}`, type]).catch(() => {});
          t.photo = url;
        } catch {}
      }
      await db.query("INSERT INTO settings (key, value) VALUES ('proof', $1) ON CONFLICT (site_id, key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()", [JSON.stringify(proof)]);
      await db.query("UPDATE settings SET value = value || '{\"photos\": true}'::jsonb WHERE site_id = 1 AND key = 'proof_setup'");
      console.log("[seed] testimonial photos copied to file storage.");
    }
  }
}

const email = process.env.ADMIN_EMAIL, password = process.env.ADMIN_PASSWORD;
if (email && password) {
  const exists = await db.query("SELECT 1 FROM users WHERE lower(email) = lower($1)", [email]);
  if (!exists.rowCount) {
    await db.query("INSERT INTO users (email, name, password_hash, role) VALUES ($1, $2, $3, 'admin')", [email, "Administrator", await bcrypt.hash(password, 10)]);
    console.log(`[seed] admin user created: ${email}`);
  }
} else {
  console.log("[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set: no admin user created.");
}
await releaseLock(db);
await db.end();
