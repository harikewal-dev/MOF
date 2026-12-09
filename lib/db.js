import fs from "node:fs";
import pg from "pg";

const globalForPg = globalThis;

/**
 * Amazon RDS: DATABASE_SSL=require encrypts the connection; with DATABASE_CA_FILE (the RDS certificate bundle,
 * included in the Docker image) the server's certificate is also verified.
 */
function sslConfig() {
  if (process.env.DATABASE_SSL !== "require") return undefined;
  if (process.env.DATABASE_CA_FILE) {
    return { rejectUnauthorized: true, ca: fs.readFileSync(process.env.DATABASE_CA_FILE, "utf8") };
  }
  return { rejectUnauthorized: false };
}

export function getPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set. Add a Postgres connection string (see README).");
  }
  if (!globalForPg.__mofPool) {
    globalForPg.__mofPool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: sslConfig(),
      max: Number(process.env.PG_POOL_MAX || 5),
      idleTimeoutMillis: 10000,
    });
  }
  return globalForPg.__mofPool;
}

export async function query(text, params = []) {
  // Without a database the site shows a setup notice; reads return nothing instead of crashing metadata.
  if (!process.env.DATABASE_URL && /^\s*SELECT/i.test(text)) return { rows: [], rowCount: 0 };
  return getPool().query(text, params);
}

export async function one(text, params = []) {
  const { rows } = await query(text, params);
  return rows[0] || null;
}

export async function many(text, params = []) {
  const { rows } = await query(text, params);
  return rows;
}
