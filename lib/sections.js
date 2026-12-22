/**
 * Parts of the dashboard a login can be limited to. A login with sections = NULL sees everything its role allows.
 * Used by the API guard (server), the menu and the overview.
 */
export const SECTIONS = [
  ["blog", "Blog posts", "Write, edit and schedule blog posts (with Claude)"],
  ["jobs", "Jobs & applications", "Job postings and the applications inbox"],
  ["pages", "Pages", "Website pages (with Claude)"],
  ["leads", "Leads", "Demo requests and contact form messages"],
  ["testimonials", "Testimonials", "Testimonials and case studies"],
  ["menus", "Header & footer", "Menus, top bar and footer"],
];
export const SECTION_KEYS = SECTIONS.map(([k]) => k);

/** Which section an admin API path belongs to. "*" = always allowed; null = not allowed for limited logins. */
export function sectionForApi(path, method) {
  const p = String(path || "").replace(/^\/api\/admin\//, "");
  const [a, b] = p.split(/[/?]/);
  if (["auth", "media", "upload"].includes(a)) return "*";
  if (a === "design" && method === "GET") return "*";
  if (a === "sites" && (method === "GET" ? !b || b === "select" : b === "select")) return "*";
  if (a === "pages" || (a === "ai" && (b === "page-edit" || b === "page-new"))) return "pages";
  if (a === "posts" || (a === "ai" && (b === "blog" || b === "rewrite"))) return "blog";
  if (a === "jobs" || a === "applications") return "jobs";
  if (a === "leads" || a === "monday") return "leads";
  if (a === "settings" && b === "proof") return "testimonials";
  if (a === "navigation") return "menus";
  return null;
}

export const canSee = (user, section) => !user?.sections || user.sections.includes(section);
