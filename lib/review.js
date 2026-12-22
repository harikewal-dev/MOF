import crypto from "node:crypto";
import { getSetting } from "./settings";
import { query } from "./db";

/**
 * Clinician sign-off for AI-written content. A sign-off covers one exact version of the content (its hash):
 * any later change, by AI or by hand, needs a new sign-off before it can go live.
 */
export const contentHash = (...parts) => crypto.createHash("sha256").update(parts.map((p) => String(p ?? "")).join("\u0000")).digest("hex");

export async function reviewRequired(siteId) {
  const c = await getSetting("compliance", siteId);
  return c?.medicalReview !== false;
}

export const reviewerName = (user) => `${user.name || user.email}${user.reviewer_title ? `, ${user.reviewer_title}` : ""}`;

/** Separate audit entry, so sign-offs are easy to find and export. */
export async function logSignoff(user, siteId, what, id, ip) {
  await query("INSERT INTO audit_log (user_id, user_email, site_id, method, path, status, ip) VALUES ($1,$2,$3,'REVIEW',$4,200,$5)",
    [user.id, user.email, siteId, `/${what}/${id}/signoff`, ip || ""]).catch(() => {});
}
