"use client";
import { usePathname } from "next/navigation";

const LINKS = [
  ["", [["/admin", "Overview"]]],
  ["Content", [["/admin/pages", "Pages"], ["/admin/posts", "Blog posts"], ["/admin/posts/new", "✦ New post (AI or manual)"], ["/admin/testimonials", "Testimonials & case studies"], ["/admin/media", "Files & media"], ["/admin/navigation", "Header & footer"]]],
  ["Careers", [["/admin/jobs", "Job postings"], ["/admin/applications", "Applications"]]],
  ["Leads", [["/admin/leads", "Demo requests & Daisy"]]],
  ["Site", [["/admin/seo-migration", "SEO migration check"], ["/admin/redirects", "Redirects"], ["/admin/import", "Import from WordPress"], ["/admin/settings", "Settings & Claude AI"], ["/admin/users", "Users"]]],
];

export default function AdminNav({ user }) {
  const path = (usePathname() || "/").replace(/(.)\/$/, "$1");
  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST", headers: { "x-mof-admin": "1" } });
    window.location.href = "/admin/login";
  }
  const active = (href) => (href === "/admin" ? path === "/admin" : path === href || (path.startsWith(href + "/") && href !== "/admin/posts") || (href === "/admin/posts" && /^\/admin\/posts\/\d+/.test(path)));
  return (
    <aside className="a-side">
      <a className="a-brand" href="/admin">Medical Office Force<small>Website dashboard</small></a>
      <nav className="a-nav" aria-label="Dashboard">
        {LINKS.map(([sec, items]) => (
          <div key={sec || "top"}>
            {sec ? <div className="a-sec">{sec}</div> : null}
            {items.map(([href, label]) => <a key={href} href={href} aria-current={active(href) ? "page" : undefined}>{label}</a>)}
          </div>
        ))}
        <div className="a-sec">Website</div>
        <a href="/" target="_blank" rel="noopener">View site ↗</a>
      </nav>
      <div className="a-user">
        <div style={{ color: "#fff" }}>{user.name || user.email}</div>
        <div style={{ marginBottom: 6 }}>{user.email} · {user.role}</div>
        <button type="button" onClick={logout}>Sign out</button>
      </div>
    </aside>
  );
}
