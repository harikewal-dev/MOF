import bcrypt from "bcryptjs";
import { requireApiUser, hashPassword, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { one, query } from "@/lib/db";

/** Any signed-in user changes their own password (current password required). */
export const POST = handler(async (request) => {
  const me = await requireApiUser(request, "editor");
  const b = await body(request);
  const row = await one("SELECT password_hash FROM users WHERE id = $1", [me.id]);
  if (!row || !(await bcrypt.compare(String(b.current || ""), row.password_hash))) throw new HttpError(400, "Your current password is not right.");
  const next = String(b.next || "");
  if (next.length < 10) throw new HttpError(400, "Use at least 10 characters for the new password.");
  if (next === String(b.current)) throw new HttpError(400, "Choose a password different from the current one.");
  await query("UPDATE users SET password_hash = $2, failed_logins = 0, locked_until = NULL WHERE id = $1", [me.id, await hashPassword(next)]);
  return json({ ok: true });
});
