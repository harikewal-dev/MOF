import { requireTeam, hashPassword, HttpError } from "@/lib/auth";
import { cleanSiteIds } from "@/lib/users";
import { SECTION_KEYS } from "@/lib/sections";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";

export const PUT = handler(async (request, { params }) => {
  const me = await requireTeam(request, "admin");
  const { id } = await params;
  const b = await body(request);
  if (b.siteIds !== undefined) {
    if (Number(id) === me.id && b.siteIds !== null) throw new HttpError(400, "You cannot limit your own access.");
    await query("UPDATE users SET site_ids = $2 WHERE id = $1", [id, await cleanSiteIds(b.siteIds)]);
  }
  if (b.role) {
    if (!["admin", "publisher", "editor"].includes(b.role)) throw new HttpError(400, "Unknown role.");
    if (Number(id) === me.id && b.role !== "admin") throw new HttpError(400, "You cannot remove your own admin role.");
    await query("UPDATE users SET role = $2 WHERE id = $1", [id, b.role]);
  }
  if (b.password) {
    if (String(b.password).length < 10) throw new HttpError(400, "Passwords need at least 10 characters.");
    await query("UPDATE users SET password_hash = $2, failed_logins = 0, locked_until = NULL WHERE id = $1", [id, await hashPassword(b.password)]);
  }
  if (b.is_reviewer !== undefined || b.reviewer_title !== undefined) {
    await query("UPDATE users SET is_reviewer = COALESCE($2, is_reviewer), reviewer_title = COALESCE($3, reviewer_title) WHERE id = $1",
      [id, b.is_reviewer === undefined ? null : !!b.is_reviewer, b.reviewer_title === undefined ? null : String(b.reviewer_title).trim().slice(0, 80)]);
  }
  if (b.sections !== undefined) {
    if (Number(id) === me.id && b.sections !== null) throw new HttpError(400, "You cannot limit your own access.");
    const sections = Array.isArray(b.sections) ? [...new Set(b.sections.filter((k) => SECTION_KEYS.includes(k)))] : null;
    if (sections && !sections.length) throw new HttpError(400, "Tick at least one part of the dashboard, or choose Everything.");
    await query("UPDATE users SET sections = $2 WHERE id = $1", [id, sections]);
  }
  if (b.unlock) await query("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [id]);
  if (b.name !== undefined) await query("UPDATE users SET name = $2 WHERE id = $1", [id, String(b.name).slice(0, 100)]);
  return json({ ok: true });
});

export const DELETE = handler(async (request, { params }) => {
  const me = await requireTeam(request, "admin");
  const { id } = await params;
  if (Number(id) === me.id) throw new HttpError(400, "You cannot delete your own account.");
  const admins = await one("SELECT count(*)::int AS n FROM users WHERE role = 'admin' AND site_ids IS NULL AND id <> $1", [id]);
  if (!admins.n) throw new HttpError(400, "Keep at least one admin.");
  await query("DELETE FROM users WHERE id = $1", [id]);
  return json({ ok: true });
});
