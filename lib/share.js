import crypto from "node:crypto";
import { one, query } from "./db";

/** Private preview links for draft sites. Only a hash of the token is stored; the link is shown once when made. */
export const SHARE_COOKIE = "mof_share";
export const hashToken = (t) => crypto.createHash("sha256").update(String(t || "")).digest("hex");
export const newToken = () => crypto.randomBytes(24).toString("base64url");

/** The share link for this token if it is still valid (not turned off, not expired), else null. */
export async function validShare(token, siteId) {
  if (!token || token.length < 20) return null;
  const row = await one("SELECT * FROM share_links WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()", [hashToken(token)]).catch(() => null);
  if (!row || (siteId && row.site_id !== Number(siteId))) return null;
  return row;
}

export async function countView(id) {
  await query("UPDATE share_links SET views = views + 1, last_view = now() WHERE id = $1", [id]).catch(() => {});
}
