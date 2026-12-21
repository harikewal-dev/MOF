import bcrypt from "bcryptjs";
import { createSession } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";

// Per address (this server instance) and per account (database, so it holds across all servers).
const attempts = new Map();
const MAX_FAILS = 8;
const LOCK_MINUTES = 15;

async function log(user, email, status, ip, what) {
  await query("INSERT INTO audit_log (user_id, user_email, method, path, status, ip) VALUES ($1,$2,'AUTH',$3,$4,$5)",
    [user?.id || null, String(email || "").slice(0, 200), `/auth/${what}`, status, ip]).catch(() => {});
}

export const POST = handler(async (request) => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const a = (attempts.get(ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (a.length >= 10) return json({ error: "Too many attempts. Wait 15 minutes and try again." }, 429);
  const { email, password } = await body(request);
  const addr = String(email || "").trim();
  const user = await one("SELECT * FROM users WHERE lower(email) = lower($1)", [addr]);
  if (user?.locked_until && new Date(user.locked_until) > new Date()) {
    await log(user, addr, 423, ip, "locked");
    return json({ error: `This account is locked for a few minutes after too many wrong passwords. Try again after ${new Date(user.locked_until).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}, or ask an admin to reset the password.` }, 423);
  }
  const ok = user ? await bcrypt.compare(String(password || ""), user.password_hash) : false;
  if (!ok) {
    attempts.set(ip, [...a, now]);
    if (user) {
      const r = await one(
        `UPDATE users SET failed_logins = failed_logins + 1,
           locked_until = CASE WHEN failed_logins + 1 >= $2 THEN now() + make_interval(mins => $3) ELSE locked_until END
         WHERE id = $1 RETURNING failed_logins`, [user.id, MAX_FAILS, LOCK_MINUTES]);
      await log(user, addr, 401, ip, r?.failed_logins >= MAX_FAILS ? "locked" : "login-failed");
    } else await log(null, addr, 401, ip, "login-failed");
    return json({ error: "Email or password is incorrect." }, 401);
  }
  attempts.delete(ip);
  await query("UPDATE users SET failed_logins = 0, locked_until = NULL WHERE id = $1", [user.id]);
  await log(user, addr, 200, ip, "login");
  await createSession(user);
  return json({ ok: true });
});
