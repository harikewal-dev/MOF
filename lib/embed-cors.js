/**
 * Lets the booking form on pasted-in copies of our pages (for example in the staging CMS's custom HTML
 * blocks) send enquiries to this site. Only the listed sites are allowed; add more with EMBED_ORIGINS
 * (comma separated, full origins such as https://example.com).
 */
const DEFAULT_ORIGINS = [
  "https://cms-admin-staging.medicalofficeforce.com",
  "https://medicalofficeforce.com",
  "https://www.medicalofficeforce.com",
];

export function allowedOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const extra = (process.env.EMBED_ORIGINS || "").split(",").map((s) => s.trim().replace(/\/$/, "")).filter(Boolean);
  return [...DEFAULT_ORIGINS, ...extra].includes(origin) ? origin : null;
}

export function withCors(request, response) {
  const origin = allowedOrigin(request);
  if (origin) {
    response.headers.set("Access-Control-Allow-Origin", origin);
    response.headers.set("Vary", "Origin");
  }
  return response;
}

export function preflight(request) {
  const origin = allowedOrigin(request);
  const headers = { Vary: "Origin" };
  if (origin) Object.assign(headers, {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-Idempotency-Key",
    "Access-Control-Max-Age": "86400",
  });
  return new Response(null, { status: origin ? 204 : 403, headers });
}
