import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { one } from "./db";

const COOKIE = "mof_admin";
const ROLE_RANK = { editor: 1, publisher: 2, admin: 3 };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set (32+ characters).");
  return new TextEncoder().encode(s);
}

export async function verifyLogin(email, password) {
  const user = await one("SELECT * FROM users WHERE lower(email) = lower($1)", [String(email || "").trim()]);
  if (!user) return null;
  const ok = await bcrypt.compare(String(password || ""), user.password_hash);
  return ok ? user : null;
}

export async function createSession(user) {
  const token = await new SignJWT({ uid: user.id, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(COOKIE);
}

export async function getUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const user = await one("SELECT id, email, name, role FROM users WHERE id = $1", [payload.uid]);
    return user || null;
  } catch {
    return null;
  }
}

export function hasRole(user, role) {
  return !!user && (ROLE_RANK[user.role] || 0) >= (ROLE_RANK[role] || 99);
}

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * For admin API routes. Requires a signed-in user with at least `role`, and for
 * write requests a custom header that cross-site forms cannot send (CSRF guard).
 */
export async function requireApiUser(request, role = "editor") {
  if (request && request.method !== "GET" && request.headers.get("x-mof-admin") !== "1") {
    throw new HttpError(403, "Missing admin request header.");
  }
  const user = await getUser();
  if (!user) throw new HttpError(401, "Please sign in again.");
  if (!hasRole(user, role)) throw new HttpError(403, "Your role cannot do this.");
  return user;
}

export function hashPassword(pw) {
  return bcrypt.hash(pw, 10);
}
