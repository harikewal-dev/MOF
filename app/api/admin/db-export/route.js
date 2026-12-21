import fs from "node:fs";
import path from "node:path";
import { requireTeam, HttpError } from "@/lib/auth";
import { handler, json } from "@/lib/api";
import { query } from "@/lib/db";

/**
 * Database copy for moving hosts (e.g. Vercel → AWS RDS). MOF team admins only; every call is in audit_log.
 *   ?meta=1                         → schema.sql, tables in load order with row counts, serial columns
 *   ?table=pages&offset=0&limit=25  → rows as JSON, in primary-key order
 * The dashboard assembles these into one .sql file that loads into an empty PostgreSQL database.
 */
export const dynamic = "force-dynamic";

// Parents before children (foreign keys).
const TABLES = ["sites", "users", "pages", "page_versions", "posts", "jobs", "job_applications", "leads", "settings", "redirects", "media", "audit_log"];

async function pkCols(table) {
  const r = await query(
    `SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
     WHERE i.indrelid = $1::regclass AND i.indisprimary ORDER BY array_position(i.indkey, a.attnum)`, [table]);
  return r.rows.map((x) => x.attname);
}

export const GET = handler(async (request) => {
  await requireTeam(request, "admin");
  const u = new URL(request.url);
  const head = { "cache-control": "no-store" };

  if (u.searchParams.get("meta")) {
    const schema = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
    const tables = [];
    for (const t of TABLES) {
      const exists = (await query("SELECT to_regclass($1) AS r", [`public.${t}`])).rows[0].r;
      if (!exists) continue;
      const count = Number((await query(`SELECT count(*)::int AS n FROM "${t}"`)).rows[0].n);
      const serial = (await query(
        `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_default LIKE 'nextval(%'`, [t])).rows.map((x) => x.column_name);
      tables.push({ name: t, count, serial });
    }
    const version = (await query("SHOW server_version")).rows[0].server_version;
    const res = json({ schema, tables, version, madeAt: new Date().toISOString() });
    Object.entries(head).forEach(([k, v]) => res.headers.set(k, v));
    return res;
  }

  const table = u.searchParams.get("table") || "";
  if (!TABLES.includes(table)) throw new HttpError(400, "Unknown table.");
  const offset = Math.max(0, parseInt(u.searchParams.get("offset") || "0", 10) || 0);
  const limit = Math.min(1000, Math.max(1, parseInt(u.searchParams.get("limit") || "200", 10) || 200));
  const pk = await pkCols(table);
  const order = (pk.length ? pk : ["ctid"]).map((c) => (c === "ctid" ? "ctid" : `"${c}"`)).join(", ");
  const r = await query(`SELECT row_to_json(x) AS r FROM (SELECT * FROM "${table}" ORDER BY ${order} OFFSET $1 LIMIT $2) x`, [offset, limit]);
  const res = json({ rows: r.rows.map((x) => x.r) });
  Object.entries(head).forEach(([k, v]) => res.headers.set(k, v));
  return res;
});
