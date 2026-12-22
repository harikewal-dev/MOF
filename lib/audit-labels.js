/** Plain-language description of an audit_log entry (method + path), shared by the dashboard and the CSV export. */
const AREAS = {
  pages: "page", posts: "blog post", jobs: "job posting", applications: "job application", leads: "lead",
  media: "file", upload: "file", redirects: "redirect", navigation: "header & footer", settings: "setting",
  users: "user", sites: "website", design: "design", testimonials: "testimonial", monday: "monday.com",
  hosting: "hosting", import: "WordPress import", "import-site": "website import", "seo-migration": "SEO check",
  "db-export": "database copy", proof: "testimonial",
};
const VERB = { POST: "Created", PUT: "Changed", PATCH: "Changed", DELETE: "Deleted", GET: "Opened" };

export function auditLabel(method, path) {
  const p = String(path || "");
  if (method === "AUTH") {
    if (p.endsWith("/login")) return "Signed in";
    if (p.endsWith("/locked")) return "Account locked (too many wrong passwords)";
    return "Sign-in failed";
  }
  if (method === "REVIEW") { const m = p.match(/^\/(pages|posts)\/(\d+)/); return `Clinician sign-off: ${m?.[1] === "posts" ? "blog post" : "page"} #${m?.[2] || "?"}`; }
  if (p.startsWith("/api/admin/auth/logout")) return "Signed out";
  if (p.startsWith("/api/admin/db-export")) return "Downloaded the database copy";
  const m = p.match(/^\/api\/admin\/([^/?]+)(?:\/([^/?]+))?(?:\/([^/?]+))?/);
  if (!m) return `${method} ${p}`;
  const [, area, id, sub] = m;
  if (area === "ai") return `Used AI (${(id || "").replace(/-/g, " ")})`;
  if (area === "pages" && sub === "restore") return "Restored an older page version";
  if (area === "settings") return `${method === "GET" ? "Opened" : "Saved"} settings: ${(id || "").replace(/-/g, " ")}`;
  const noun = AREAS[area] || area.replace(/-/g, " ");
  const verb = VERB[method] || method;
  return `${verb} ${noun}${id && /^\d+$/.test(id) ? ` #${id}` : ""}${sub ? ` (${sub.replace(/-/g, " ")})` : ""}`;
}
