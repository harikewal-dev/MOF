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
await client.end();
console.log("[migrate] schema is up to date.");
