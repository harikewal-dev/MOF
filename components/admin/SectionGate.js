"use client";
import { usePathname } from "next/navigation";

/** Which dashboard screens belong to which part (for section-limited logins). null = not for limited logins. */
function sectionForPath(p) {
  if (p === "/admin" || p === "/admin/" || p.startsWith("/admin/account") || p.startsWith("/admin/media")) return "*";
  if (p.startsWith("/admin/posts")) return "blog";
  if (p.startsWith("/admin/pages")) return "pages";
  if (p.startsWith("/admin/jobs") || p.startsWith("/admin/applications")) return "jobs";
  if (p.startsWith("/admin/leads")) return "leads";
  if (p.startsWith("/admin/testimonials")) return "testimonials";
  if (p.startsWith("/admin/navigation")) return "menus";
  return null;
}

export default function SectionGate({ sections, children }) {
  const path = (usePathname() || "/admin").replace(/\/$/, "") || "/admin";
  if (!Array.isArray(sections)) return children;
  const need = sectionForPath(path);
  if (need === "*" || (need && sections.includes(need))) return children;
  return (
    <div className="a-card" style={{ maxWidth: 560 }}>
      <h1 style={{ marginTop: 0 }}>Not part of your access</h1>
      <p className="a-muted">Your login covers only some parts of this dashboard. Ask your administrator if you need this one.</p>
      <a className="a-btn" href="/admin">Back to overview</a>
    </div>
  );
}
