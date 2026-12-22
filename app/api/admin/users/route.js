import { requireTeam, hashPassword, HttpError } from "@/lib/auth";
import { cleanSiteIds } from "@/lib/users";
import { SECTION_KEYS } from "@/lib/sections";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";

export const GET = handler(async (request) => {
  await requireTeam(request, "admin");
  return json({ users: await many("SELECT id, email, name, role, site_ids, created_at, is_reviewer, reviewer_title, locked_until, sections FROM users ORDER BY id") });
});

export const POST = handler(async (request) => {
  await requireTeam(request, "admin");
  const b = await body(request);
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "Enter a valid email.");
  if (String(b.password || "").length < 10) throw new HttpError(400, "Passwords need at least 10 characters.");
  const role = ["admin", "publisher", "editor"].includes(b.role) ? b.role : "editor";
  if (await one("SELECT 1 FROM users WHERE lower(email) = $1", [email])) throw new HttpError(409, "Someone already uses that email.");
  const siteIds = await cleanSiteIds(b.siteIds);
  const sections = Array.isArray(b.sections) ? [...new Set(b.sections.filter((k) => SECTION_KEYS.includes(k)))] : null;
  if (sections && !sections.length) throw new HttpError(400, "Tick at least one part of the dashboard, or choose Everything.");
  const row = await one("INSERT INTO users (email, name, password_hash, role, site_ids, sections) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id", [email, String(b.name || "").slice(0, 100), await hashPassword(b.password), role, siteIds, sections]);
  return json({ id: row.id });
});
