import { requireTeam } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { many } from "@/lib/db";
import { auditLabel } from "@/lib/audit-labels";

/**
 * Audit log for MOF team admins: who did what, on which site, when and from where.
 * Filters: person, site, kind (changes | sign-ins | all), from/to dates. ?format=csv downloads the filtered list.
 */
export const dynamic = "force-dynamic";

export const GET = handler(async (request) => {
  await requireTeam(request, "admin");
  const u = new URL(request.url);
  const where = [];
  const params = [];
  const add = (sql, v) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };
  const person = (u.searchParams.get("person") || "").trim();
  if (person) add("a.user_email ILIKE ?", `%${person}%`);
  const site = parseInt(u.searchParams.get("site") || "", 10);
  if (site) add("a.site_id = ?", site);
  const kind = u.searchParams.get("kind") || "changes";
  if (kind === "changes") where.push("a.method IN ('POST','PUT','PATCH','DELETE','REVIEW')");
  if (kind === "signoffs") where.push("a.method = 'REVIEW'");
  if (kind === "signins") where.push("a.method = 'AUTH'");
  if (kind === "problems") where.push("(a.status >= 400)");
  const from = u.searchParams.get("from");
  if (/^\d{4}-\d{2}-\d{2}$/.test(from || "")) add("a.at >= ?::date", from);
  const to = u.searchParams.get("to");
  if (/^\d{4}-\d{2}-\d{2}$/.test(to || "")) add("a.at < (?::date + 1)", to);
  const before = parseInt(u.searchParams.get("before") || "", 10);
  const csv = u.searchParams.get("format") === "csv";
  if (before && !csv) add("a.id < ?", before);
  const limit = csv ? 20000 : 100;
  const rows = await many(
    `SELECT a.id, a.at, a.user_email, a.site_id, s.name AS site_name, a.method, a.path, a.status, a.ip
     FROM audit_log a LEFT JOIN sites s ON s.id = a.site_id
     ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY a.id DESC LIMIT ${limit}`, params);
  const list = rows.map((r) => ({ ...r, label: auditLabel(r.method, r.path) }));
  if (csv) {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const out = ["When (UTC),Person,Website,What,Result,Address,Request"]
      .concat(list.map((r) => [new Date(r.at).toISOString(), r.user_email, r.site_name || "", r.label, r.status < 400 ? "OK" : `Refused (${r.status})`, r.ip, `${r.method} ${r.path}`].map(q).join(",")))
      .join("\n");
    return new Response(out, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="audit-log-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
  }
  const sites = await many("SELECT id, name FROM sites ORDER BY id");
  return json({ entries: list, sites, more: rows.length === limit });
});
