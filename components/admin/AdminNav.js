"use client";
import { useState } from "react";
import { usePathname } from "next/navigation";

const RANK = { editor: 1, publisher: 2, admin: 3 };

/** Menu entries: [href, label, { role, team, mofOnly, customOnly }] */
const LINKS = [
  ["", [["/admin", "Overview"]]],
  ["Content", [
    ["/admin/pages", "Pages", { section: "pages" }], ["/admin/posts", "Blog posts", { section: "blog" }], ["/admin/posts/new", "✦ New post (AI or manual)", { section: "blog" }],
    ["/admin/testimonials", "Testimonials & case studies", { section: "testimonials" }], ["/admin/media", "Files & media"],
    ["/admin/navigation", "Header & footer", { mofDesign: true, section: "menus" }], ["/admin/design", "Design", { customOnly: true, section: "full" }],
  ]],
  ["Careers", [["/admin/jobs", "Job postings", { section: "jobs" }], ["/admin/applications", "Applications", { section: "jobs" }]]],
  ["Leads", [["/admin/leads", "Leads & demo requests", { section: "leads" }]]],
  ["Site", [
    ["/admin/seo-migration", "SEO migration check", { role: "admin", section: "full" }], ["/admin/redirects", "Redirects", { section: "full" }],
    ["/admin/import", "Import from WordPress", { role: "admin", section: "full" }], ["/admin/settings", "Settings", { role: "admin", section: "full" }],
  ]],
  ["All websites", [["/admin/sites", "Websites", { team: true, section: "full" }], ["/admin/sites/new", "✦ Build a website with AI", { team: true, role: "admin", section: "full" }], ["/admin/sites/import", "Import an existing website", { team: true, role: "admin", section: "full" }], ["/admin/users", "Users", { team: true, role: "admin", section: "full" }], ["/admin/audit", "Audit log", { team: true, role: "admin", section: "full" }]]],
];

/** Website picker: a searchable list, so it stays usable with hundreds of sites. */
function SiteSwitcher({ site, sites, onPick, busy, team }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const t = q.trim().toLowerCase();
  const list = sites.filter((s) => !t || s.name.toLowerCase().includes(t) || (s.domain || "").includes(t)).slice(0, 50);
  return (
    <div className="a-site">
      <label>Website</label>
      {sites.length > 1 ? (
        <>
          <button type="button" className="a-site-btn" aria-expanded={open} disabled={busy} onClick={() => setOpen(!open)}>
            <span>{site.name}</span><span aria-hidden="true">▾</span>
          </button>
          {open ? (
            <div className="a-site-pop" role="dialog" aria-label="Switch website">
              <input autoFocus type="search" placeholder={`Search ${sites.length} websites`} value={q} onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); if (e.key === "Enter" && list[0]) onPick(list[0].id); }} />
              <ul>
                {list.map((s) => (
                  <li key={s.id}><button type="button" aria-current={s.id === site.id ? "true" : undefined} onClick={() => onPick(s.id)}>
                    <b>{s.name}</b><small>{s.domain || "no domain yet"}</small>
                  </button></li>
                ))}
                {!list.length ? <li className="a-muted" style={{ padding: 8 }}>No match</li> : null}
              </ul>
              {team ? <a className="a-site-all" href="/admin/sites">All websites →</a> : null}
            </div>
          ) : null}
        </>
      ) : <div className="a-site-one">{site.name}</div>}
      {site.domain ? <small>{site.domain}</small> : null}
    </div>
  );
}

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
    (!o.mofDesign || (site?.mode || "mof") === "mof") &&
    (!o.section || !Array.isArray(user.sections) || user.sections.includes(o.section));
  const active = (href) => (href === "/admin" ? path === "/admin" : path === href || (path.startsWith(href + "/") && href !== "/admin/posts") || (href === "/admin/posts" && /^\/admin\/posts\/\d+/.test(path)));
  const viewHref = !site || site.isDefault ? "/" : site.domain && site.status === "live" ? `https://${site.domain}/` : `/api/admin/sites/preview?id=${site.id}`;

  return (
    <aside className="a-side">
      <a className="a-brand" href="/admin">{user.team ? "MOF Websites" : site?.name || "Website"}<small>Website dashboard</small></a>
      {site ? <SiteSwitcher site={site} sites={sites} onPick={switchTo} busy={switching} team={user.team} /> : null}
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
        <div style={{ marginBottom: 6 }}>{user.email} · {user.role}{user.team ? "" : " · client"}{Array.isArray(user.sections) ? " · limited access" : ""}</div>
        <a href="/admin/account" style={{ display: "inline-block", marginRight: 10, color: "#cbd5e1" }}>My account</a>
        <button type="button" onClick={logout}>Sign out</button>
      </div>
    </aside>
  );
}
