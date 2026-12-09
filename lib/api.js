import { NextResponse } from "next/server";
import { HttpError } from "./auth";

export function json(data, status = 200) {
  return NextResponse.json(data, { status });
}

/** Wraps a route handler: turns thrown HttpErrors and unexpected errors into JSON. */
export function handler(fn) {
  return async (request, ctx) => {
    let res;
    try {
      res = await fn(request, ctx);
    } catch (e) {
      if (e instanceof HttpError) res = json({ error: e.message }, e.status);
      else if (e && e.code === "23505") res = json({ error: "That slug or address is already in use." }, 409);
      else {
        // Log the error type and place only: request bodies may hold personal information.
        console.error("[api]", request.method, new URL(request.url).pathname, e?.code || "", String(e?.message || e).slice(0, 300));
        res = json({ error: e?.message || "Something went wrong." }, 500);
      }
    }
    audit(request, res?.status || 500).catch(() => {});
    return res;
  };
}

/** Records every change made through the dashboard (not reads): who, which site, what, result. */
async function audit(request, status) {
  if (request.method === "GET" || request.method === "HEAD") return;
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/admin/") || path.startsWith("/api/admin/auth/")) return;
  const who = request.__mofUser || null;
  const { query } = await import("./db");
  await query("INSERT INTO audit_log (user_id, user_email, site_id, method, path, status, ip) VALUES ($1,$2,$3,$4,$5,$6,$7)", [
    who?.id || null, who?.email || "", request.__mofSite || null, request.method, path.slice(0, 300), status,
    (request.headers.get("x-forwarded-for") || "").split(",")[0].trim().slice(0, 60),
  ]);
}

export async function body(request) {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}
