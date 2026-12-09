"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";

const RANK = { editor: 1, publisher: 2, admin: 3 };

/** Menu entries: [href, label, { role, team, mofOnly, customOnly }] */
const LINKS = [
  ["", [["/admin", "Overview"]]],
  ["Content", [
    ["/admin/pages", "Pages"], ["/admin/posts", "Blog posts"], ["/admin/posts/new", "✦ New post (AI or manual)"],
    ["/admin/testimonials", "Testimonials & case studies"], ["/admin/media", "Files & media"],
    ["/admin/navigation", "Header & footer", { mofDesign: true }], ["/admin/design", "Design", { customOnly: true }],
  ]],
  ["Careers", [["/admin/jobs", "Job postings"], ["/admin/applications", "Applications"]]],
  ["Leads", [["/admin/leads", "Leads & demo requests"]]],
  ["Site", [
    ["/admin/seo-migration", "SEO migration check", { role: "admin" }], ["/admin/redirects", "Redirects"],
    ["/admin/import", "Import from WordPress", { role: "admin" }], ["/admin/settings", "Settings", { role: "admin" }],
  ]],
  ["All websites", [["/admin/sites", "Sites", { team: true }], ["/admin/users", "Users", { team: true, role: "admin" }]]],
];

export default function AdminNav({ user, site, sites = [] }) {
  if (typeof window !== "undefined") window.__MOF_SITE = site;
  const path = (usePathname() || "/").replace(/(.)\/$/, "$1");
  const [switching, setSwitching] = useState(false);
  async function logout() {
    await fetch("/api/admin/auth/logout", { method: "POST", headers: { "x-mof-admin": "1" } });
    window.location.href = "/admin/login";
  }
  async function switchTo(id) {
    setSwitching(true);
    const r = await fetch("/api/admin/sites/select", { method: "POST", headers: { "x-mof-admin": "1", "content-type": "application/json" }, body: JSON.stringify({ id: Number(id) }) });
    if (r.ok) window.location.href = "/admin/";
    else setSwitching(false);
  }
  const allowed = (o = {}) =>
    (!o.role || (RANK[user.role] || 0) >= RANK[o.role]) &&
    (!o.team || user.team) &&
    (!o.customOnly || site?.mode === "custom") &&
    (!o.mofDesign || site?.mode !== "custom");
  const active = (href) => (href === "/admin" ? path === "/admin" : path === href || (path.startsWith(href + "/") && href !== "/admin/posts") || (href === "/admin/posts" && /^\/admin\/posts\/\d+/.test(path)));
  const viewHref = !site || site.isDefault ? "/" : site.domain && site.status === "live" ? `https://${site.domain}/` : `/api/admin/sites/preview?id=${site.id}`;

  return (
    <aside className="a-side">
      <a className="a-brand" href="/admin">{user.team ? "MOF Websites" : site?.name || "Website"}<small>Website dashboard</small></a>
      {site ? (
        <div className="a-site">
          <label htmlFor="a-site-sel">Website</label>
          {sites.length > 1 ? (
            <select id="a-site-sel" value={site.id} disabled={switching} onChange={(e) => switchTo(e.target.value)}>
              {sites.map((s) => <option key={s.id} value={s.id}>{s.name}{s.domain ? ` · ${s.domain}` : ""}</option>)}
            </select>
          ) : (
            <div className="a-site-one">{site.name}</div>
          )}
          {site.domain ? <small>{site.domain}</small> : null}
        </div>
      ) : null}
      <nav className="a-nav" aria-label="Dashboard">
        {LINKS.map(([sec, items]) => {
          const list = items.filter(([, , o]) => allowed(o));
          if (!list.length) return null;
          return (
            <div key={sec || "top"}>
              {sec ? <div className="a-sec">{sec}</div> : null}
              {list.map(([href, label]) => <a key={href} href={href} aria-current={active(href) ? "page" : undefined}>{label}</a>)}
            </div>
          );
        })}
        <div className="a-sec">Website</div>
        <a href={viewHref} target="_blank" rel="noopener">View {site && !site.isDefault ? site.name : "site"} ↗</a>
      </nav>
      <div className="a-user">
        <div style={{ color: "#fff" }}>{user.name || user.email}</div>
        <div style={{ marginBottom: 6 }}>{user.email} · {user.role}{user.team ? "" : " · client"}</div>
        <button type="button" onClick={logout}>Sign out</button>
      </div>
    </aside>
  );
}
