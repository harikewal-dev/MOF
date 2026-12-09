import fs from "node:fs";

/** Same encrypted-connection rules as lib/db.js (Amazon RDS: DATABASE_SSL=require, DATABASE_CA_FILE). */
export function sslConfig() {
  if (process.env.DATABASE_SSL !== "require") return undefined;
  if (process.env.DATABASE_CA_FILE) return { rejectUnauthorized: true, ca: fs.readFileSync(process.env.DATABASE_CA_FILE, "utf8") };
  return { rejectUnauthorized: false };
}
