#!/usr/bin/env node
/**
 * One-time move of every file from Vercel Blob (staging) to Amazon S3 (production), then the database links are
 * switched to the new address. Run it AFTER the staging database has been restored into RDS.
 *
 *   DATABASE_URL=postgres://…rds…  DATABASE_SSL=require  AWS_REGION=us-east-1  S3_BUCKET=mof-sites-files \
 *   FILES_PUBLIC_URL=https://files.medicalofficeforce.com  [S3_KMS_KEY_ID=arn:…]  [S3_PRIVATE_BUCKET=…] \
 *   node scripts/move-files-to-s3.mjs            # dry run: lists what would move
 *   node scripts/move-files-to-s3.mjs --apply    # copies the files and rewrites the links
 *
 * Website files keep their path (…/wp-content/… stays …/wp-content/…) under public/ in the bucket.
 * CVs from job applications go to the private area (s3private://…) and are opened later through 5-minute links.
 * Safe to run again: files already in S3 are skipped, links already moved are left alone.
 */
import pg from "pg";
import { S3Client, PutObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { sslConfig } from "./pg-ssl.mjs";

const APPLY = process.argv.includes("--apply");
const { DATABASE_URL, S3_BUCKET, S3_KMS_KEY_ID, S3_PRIVATE_BUCKET } = process.env;
const REGION = process.env.S3_REGION || process.env.AWS_REGION;
const BASE = (process.env.FILES_PUBLIC_URL || `https://${S3_BUCKET}.s3.${REGION}.amazonaws.com`).replace(/\/$/, "");
if (!DATABASE_URL || !S3_BUCKET || !REGION) {
  console.error("Set DATABASE_URL, S3_BUCKET and AWS_REGION (see the comment at the top of this file).");
  process.exit(1);
}

const BLOB = /https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[^"'\s)<>\\]+/gi;
const db = new pg.Pool({ connectionString: DATABASE_URL, ssl: sslConfig() });
const s3 = new S3Client({ region: REGION });
const enc = S3_KMS_KEY_ID ? { ServerSideEncryption: "aws:kms", SSEKMSKeyId: S3_KMS_KEY_ID } : { ServerSideEncryption: "AES256" };

// Every text column of every table may hold links (pages, posts, settings JSON, site themes, media, CV links).
const { rows: cols } = await db.query(`
  SELECT table_name, column_name, data_type FROM information_schema.columns
  WHERE table_schema = 'public' AND data_type IN ('text', 'character varying', 'jsonb', 'json')
    AND table_name <> 'audit_log'`);

const found = new Map(); // blob url → { hosts }
const hosts = new Set();
for (const c of cols) {
  const { rows } = await db.query(`SELECT "${c.column_name}"::text AS v FROM "${c.table_name}" WHERE "${c.column_name}"::text ILIKE '%blob.vercel-storage.com%'`);
  for (const { v } of rows) {
    for (const m of String(v).replace(/\\\//g, "/").matchAll(BLOB)) {
      const clean = m[0].split(/[?#]/)[0];
      found.set(clean, true);
      hosts.add(new URL(clean).origin);
    }
  }
}

const cvs = new Set((await db.query("SELECT resume_url FROM job_applications WHERE resume_url ILIKE '%blob.vercel-storage.com%'")).rows.map((r) => r.resume_url.split(/[?#]/)[0]));
console.log(`${found.size} files on Vercel Blob (${cvs.size} of them CVs), in ${hosts.size} store(s).`);
if (!APPLY) {
  for (const u of [...found.keys()].slice(0, 20)) console.log("  " + u);
  console.log("Dry run. Add --apply to copy them and switch the links.");
  await db.end();
  process.exit(0);
}

const keyOf = (u) => decodeURIComponent(new URL(u).pathname).replace(/^\/+/, "");
async function exists(Bucket, Key) {
  try { await s3.send(new HeadObjectCommand({ Bucket, Key })); return true; } catch { return false; }
}

let done = 0, failed = 0;
const cvMap = new Map();
for (const u of found.keys()) {
  const isCv = cvs.has(u);
  const Bucket = isCv ? S3_PRIVATE_BUCKET || S3_BUCKET : S3_BUCKET;
  const Key = (isCv ? "private/" : "public/") + keyOf(u);
  try {
    if (!(await exists(Bucket, Key))) {
      const res = await fetch(u);
      if (!res.ok) throw new Error(`${res.status}`);
      const Body = Buffer.from(await res.arrayBuffer());
      await s3.send(new PutObjectCommand({ Bucket, Key, Body, ContentType: res.headers.get("content-type") || undefined, CacheControl: isCv ? undefined : "public, max-age=31536000", ...enc }));
    }
    if (isCv) cvMap.set(u, `s3private://${Bucket}/${Key}`);
    done++;
    if (done % 100 === 0) console.log(`  ${done} copied…`);
  } catch (e) {
    failed++;
    console.warn(`  could not copy ${u}: ${e.message}`);
  }
}
console.log(`Copied ${done}, failed ${failed}.`);
if (failed) {
  console.error("Some files failed. Links were NOT switched. Fix the failures (or rerun) before going on.");
  await db.end();
  process.exit(1);
}

// CVs: exact link → private reference.
for (const [from, to] of cvMap) await db.query("UPDATE job_applications SET resume_url = $2 WHERE split_part(split_part(resume_url, '?', 1), '#', 1) = $1", [from, to]);

// Everything else: the Blob address prefix becomes the S3/CloudFront one (the path after it is the same key).
let changed = 0;
for (const host of hosts) {
  for (const c of cols) {
    const cast = c.data_type === "jsonb" ? "::jsonb" : c.data_type === "json" ? "::json" : "";
    const r = await db.query(
      `UPDATE "${c.table_name}" SET "${c.column_name}" = replace("${c.column_name}"::text, $1, $2)${cast} WHERE "${c.column_name}"::text LIKE $3`,
      [host + "/", BASE + "/public/", "%" + host + "/%"]
    );
    changed += r.rowCount;
    // The same links written inside escaped JSON (https:\/\/…), as page builders store them.
    const esc = (x) => x.replace(/\//g, "\\/");
    const r2 = await db.query(
      `UPDATE "${c.table_name}" SET "${c.column_name}" = replace("${c.column_name}"::text, $1, $2)${cast} WHERE strpos("${c.column_name}"::text, $1) > 0`,
      [esc(host + "/"), esc(BASE + "/public/")]
    );
    changed += r2.rowCount;
  }
}
console.log(`Switched links in ${changed} rows. Done.`);
await db.end();
