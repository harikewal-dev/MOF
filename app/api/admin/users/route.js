import { requireApiUser, hashPassword, HttpError } from "@/lib/auth";
import { handler, json, body } from "@/lib/api";
import { many, one } from "@/lib/db";

export const GET = handler(async (request) => {
  await requireApiUser(request, "admin");
  return json({ users: await many("SELECT id, email, name, role, created_at FROM users ORDER BY id") });
});

export const POST = handler(async (request) => {
  await requireApiUser(request, "admin");
  const b = await body(request);
  const email = String(b.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new HttpError(400, "Enter a valid email.");
  if (String(b.password || "").length < 10) throw new HttpError(400, "Passwords need at least 10 characters.");
  const role = ["admin", "publisher", "editor"].includes(b.role) ? b.role : "editor";
  const row = await one("INSERT INTO users (email, name, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id", [email, String(b.name || "").slice(0, 100), await hashPassword(b.password), role]);
  return json({ id: row.id });
});
