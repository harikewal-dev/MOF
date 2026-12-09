import { many, one } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { getAIConfig } from "@/lib/claude";
import { getSetting } from "@/lib/settings";
import { blobEnabled } from "@/lib/blob";

export default async function Overview() {
  const user = await getUser();
  const [posts, jobs, leads, apps, pages, recentLeads, pending, ai, tracking] = await Promise.all([
    many("SELECT status, count(*)::int AS n FROM posts GROUP BY status"),
    one("SELECT count(*) FILTER (WHERE status='open')::int AS open, count(*)::int AS total FROM jobs"),
    one("SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month, count(*) FILTER (WHERE status='new')::int AS fresh FROM leads"),
    one("SELECT count(*) FILTER (WHERE status='new')::int AS fresh, count(*)::int AS total FROM job_applications"),
    one("SELECT count(*)::int AS total FROM pages"),
    many("SELECT id, name, practice, service, created_at FROM leads ORDER BY created_at DESC LIMIT 5"),
    many("SELECT id, title, updated_at, source FROM posts WHERE status='pending' ORDER BY updated_at DESC LIMIT 5"),
    getAIConfig(),
    getSetting("tracking"),
  ]);
  const ps = Object.fromEntries(posts.map((p) => [p.status, p.n]));
  const checks = [
    [!!ai.connected, "Claude AI connected", "/admin/settings"],
    [(ps.published || 0) > 0, "Blog posts imported or published", "/admin/import"],
    [jobs.total > 0, "Job postings added", "/admin/import"],
    [!!tracking.gtmId || !!tracking.ga4Id, "Analytics (GTM or GA4) set up", "/admin/settings"],
    [!!tracking.googleVerification, "Google Search Console verification tag", "/admin/settings"],
    [blobEnabled(), "Vercel Blob connected for image uploads", "/admin/settings"],
    [process.env.SITE_INDEXABLE === "true", "Site open to search engines (launch day only)", "/admin/settings"],
  ];
  return (
    <>
      <div className="a-head"><div><h1>Welcome, {user.name || user.email}</h1><p>Everything on the website, in one place.</p></div>
        <div className="a-row"><a className="a-btn ai" href="/admin/posts/new">✦ Write a post with Claude</a><a className="a-btn" href="/admin/pages">Edit a page</a></div></div>
      <div className="a-grid a-g4">
        <a className="a-card" href="/admin/leads" style={{ textDecoration: "none", color: "inherit" }}><div className="a-stat">{leads.month}</div><div className="a-stat-l">Demo requests, last 30 days ({leads.fresh} new)</div></a>
        <a className="a-card" href="/admin/posts" style={{ textDecoration: "none", color: "inherit" }}><div className="a-stat">{ps.published || 0}</div><div className="a-stat-l">Published posts · {ps.pending || 0} awaiting review · {ps.draft || 0} drafts</div></a>
        <a className="a-card" href="/admin/jobs" style={{ textDecoration: "none", color: "inherit" }}><div className="a-stat">{jobs.open}</div><div className="a-stat-l">Open jobs · {apps.fresh} new applications</div></a>
        <a className="a-card" href="/admin/pages" style={{ textDecoration: "none", color: "inherit" }}><div className="a-stat">{pages.total}</div><div className="a-stat-l">Website pages</div></a>
      </div>
      <div className="a-grid a-g2">
        <div className="a-card"><h2>Waiting for approval</h2>
          {pending.length ? <ul>{pending.map((p) => <li key={p.id}><a href={`/admin/posts/${p.id}`}>{p.title}</a> <span className="a-muted">({p.source})</span></li>)}</ul> : <p className="a-muted">No posts are waiting for review.</p>}
        </div>
        <div className="a-card"><h2>Latest demo requests</h2>
          {recentLeads.length ? <ul>{recentLeads.map((l) => <li key={l.id}><b>{l.name}</b>, {l.practice} <span className="a-muted">· {l.service}</span></li>)}</ul> : <p className="a-muted">No demo requests yet.</p>}
        </div>
      </div>
      <div className="a-card"><h2>Launch checklist</h2>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>{checks.map(([ok, label, href]) => <li key={label} style={{ padding: "4px 0" }}>{ok ? "✅" : "⬜"} <a href={href}>{label}</a></li>)}</ul>
      </div>
    </>
  );
}
