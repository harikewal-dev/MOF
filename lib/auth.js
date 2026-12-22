import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { one } from "./db";

const COOKIE = "mof_admin";
// Dashboard sign-ins expire after 12 hours (SESSION_HOURS), so an unattended computer doesn't stay signed in.
const SESSION_HOURS = Math.min(168, Math.max(1, Number(process.env.SESSION_HOURS) || 12));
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
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * SESSION_HOURS,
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
    const user = await one("SELECT id, email, name, role, site_ids, is_reviewer, reviewer_title, sections FROM users WHERE id = $1", [payload.uid]);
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
  if (request) request.__mofUser = { id: user.id, email: user.email };
  if (!hasRole(user, role)) throw new HttpError(403, "Your role cannot do this.");
  // Section-limited logins (for example blog only) can reach only those parts of the dashboard.
  if (request && Array.isArray(user.sections)) {
    const { sectionForApi } = await import("./sections");
    const sec = sectionForApi(new URL(request.url).pathname, request.method);
    if (sec !== "*" && !(sec && user.sections.includes(sec))) throw new HttpError(403, "Your login doesn't include this part of the dashboard. Ask an administrator for access.");
  }
  return user;
}

export function hashPassword(pw) {
  return bcrypt.hash(pw, 10);
}

/** Team members (no site list) may use every site; client logins only the sites they are given. */
export function isTeam(user) {
  return !!user && (user.site_ids == null);
}
export function canUseSite(user, siteId) {
  return !!user && (user.site_ids == null || user.site_ids.map(Number).includes(Number(siteId)));
}

/** The site the dashboard is working on: the one picked in the site switcher, if this user may use it. */
export async function adminSite(user) {
  const { siteList, getSiteById, ADMIN_SITE_COOKIE } = await import("./site");
  const sites = (await siteList()).filter((s) => s.status !== "archived" && canUseSite(user, s.id));
  const jar = await cookies();
  const want = Number(jar.get(ADMIN_SITE_COOKIE)?.value || 0);
  const pick = sites.find((s) => s.id === want) || sites.find((s) => s.is_default) || sites[0];
  return pick ? getSiteById(pick.id) : null;
}

/** For dashboard API routes that work on one site's content. */
export async function requireSite(request, role = "editor") {
  const user = await requireApiUser(request, role);
  const site = await adminSite(user);
  if (!site) throw new HttpError(403, "Your login has no website yet. Ask an administrator to give you access.");
  if (request) request.__mofSite = site.id;
  return { user, site };
}

/** For things only the MOF team may do (sites, users). */
export async function requireTeam(request, role = "admin") {
  const user = await requireApiUser(request, role);
  if (!isTeam(user)) throw new HttpError(403, "Only the Medical Office Force team can do this.");
  return user;
}
