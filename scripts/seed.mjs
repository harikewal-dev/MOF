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
  const HOME_VERSION = 13;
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
