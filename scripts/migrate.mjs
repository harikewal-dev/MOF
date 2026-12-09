import fs from "node:fs";
import path from "node:path";
import pg from "pg";

if (!process.env.DATABASE_URL) {
  console.log("[migrate] DATABASE_URL not set, skipping.");
  process.exit(0);
}
const sql = fs.readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query(sql);

// Keep the exact WordPress URL structure (safe to run on every build; does nothing once applied).
// 1) Pages that were renamed in the new design go back to their WordPress address.
const RENAMES = [
  ["book-demo", "request-a-demo"],
  ["patient-collections", "patient-collection-solutions-improve-healthcare-revenue-recovery"],
  ["ai-receptionist-pilot-program", "30-day-bespoke-ai-receptionist-pilot-program"],
];
for (const [from, to] of RENAMES) {
  await client.query("UPDATE pages SET slug = $2, updated_at = now() WHERE slug = $1 AND NOT EXISTS (SELECT 1 FROM pages WHERE slug = $2)", [from, to]);
  const re = `/${from}/?([^a-zA-Z0-9/-]|$)`;
  const rep = `/${to}/\\1`;
  await client.query("UPDATE pages SET html = regexp_replace(html, $1, $2, 'g') WHERE html ~ $1", [re, rep]);
  await client.query("UPDATE posts SET body_html = regexp_replace(body_html, $1, $2, 'g') WHERE body_html ~ $1", [re, rep]);
  await client.query("UPDATE settings SET value = regexp_replace(value::text, $1, $2, 'g')::jsonb WHERE value::text ~ $1", [re, rep]);
  await client.query("DELETE FROM redirects WHERE source IN ($1, $2)", [`/${to}`, `/${to}/`]);
  await client.query("UPDATE redirects SET destination = $2 WHERE destination IN ($1, $1 || '/')", [`/${from}`, `/${to}/`]);
  await client.query("INSERT INTO redirects (source, destination) VALUES ($1, $2) ON CONFLICT (source) DO NOTHING", [`/${from}`, `/${to}/`]);
}
// 2) Blog posts and categories are served at their WordPress addresses again, so the old detours go.
await client.query("DELETE FROM redirects WHERE destination LIKE '/blog/%' AND source = '/' || split_part(destination, '/', 3)");
await client.query("DELETE FROM redirects WHERE source LIKE '/category/%' AND destination LIKE '/blog?category=%'");
// 3) Every internal destination ends with a slash, like the WordPress site did.
await client.query("UPDATE redirects SET destination = destination || '/' WHERE destination ~ '^/[^?#.]*[^/]$'");
await client.end();
console.log("[migrate] schema is up to date.");
