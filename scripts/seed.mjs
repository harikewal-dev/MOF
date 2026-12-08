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
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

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
     VALUES ($1,$2,$2,$3,$4,'published',$5,'template') ON CONFLICT (slug) DO NOTHING`,
    [p.slug, p.title, p.meta_description || "", p.html, !!p.noindex]
  );
  added += r.rowCount;
}
console.log(`[seed] pages: ${added} added, ${pages.length - added} already present.`);

const redirects = [
  ["/request-a-demo", "/book-demo"],
  ["/technology-solutions", "/our-services"],
  ["/aws", "/healthcare-it"],
  ["/lena-ai-voice-receptionist", "/ai-voice-agent-for-healthcare"],
  ["/30-day-bespoke-ai-receptionist-pilot-program", "/ai-receptionist-pilot-program"],
  ["/30-day-bespoke-pilot-program-for-ai-receptionist", "/ai-receptionist-pilot-program"],
  ["/patient-collection-solutions-improve-healthcare-revenue-recovery", "/patient-collections"],
  ["/patient-collection-solutions", "/patient-collections"],
  ["/category/rcm", "/blog?category=RCM"],
  ["/category/rpm", "/blog?category=RPM"],
  ["/category/rtm", "/blog?category=RTM"],
  ["/category/ccm", "/blog?category=CCM"],
  ["/category/ai", "/blog?category=AI"],
  ["/category/cms", "/blog?category=CMS"],
  ["/category/hhm", "/blog?category=HHM"],
];
let r = 0;
for (const [s, d] of redirects) r += (await db.query("INSERT INTO redirects (source, destination) VALUES ($1,$2) ON CONFLICT (source) DO NOTHING", [s, d])).rowCount;
console.log(`[seed] redirects: ${r} added.`);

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
await db.end();
