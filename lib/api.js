import { NextResponse } from "next/server";
import { HttpError } from "./auth";

export function json(data, status = 200) {
  return NextResponse.json(data, { status });
}

/** Wraps a route handler: turns thrown HttpErrors and unexpected errors into JSON. */
export function handler(fn) {
  return async (request, ctx) => {
    try {
      return await fn(request, ctx);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      if (e && e.code === "23505") return json({ error: "That slug or address is already in use." }, 409);
      console.error(e);
      return json({ error: e?.message || "Something went wrong." }, 500);
    }
  };
}

export async function body(request) {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}
