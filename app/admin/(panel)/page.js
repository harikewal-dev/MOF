import { many, one } from "@/lib/db";
import { getUser, adminSite, isTeam } from "@/lib/auth";
import { getAIConfig } from "@/lib/claude";
import { getSetting } from "@/lib/settings";
import { blobEnabled } from "@/lib/blob";

export default async function Overview() {
  const user = await getUser();
  const site = await adminSite(user);
  const S = [site.id];
  const [posts, jobs, leads, apps, pages, recentLeads, pending, ai, tracking] = await Promise.all([
    many("SELECT status, count(*)::int AS n FROM posts WHERE site_id = $1 GROUP BY status", S),
    one("SELECT count(*) FILTER (WHERE status='open')::int AS open, count(*)::int AS total FROM jobs WHERE site_id = $1", S),
    one("SELECT count(*)::int AS total, count(*) FILTER (WHERE created_at > now() - interval '30 days')::int AS month, count(*) FILTER (WHERE status='new')::int AS fresh FROM leads WHERE site_id = $1", S),
    one("SELECT count(*) FILTER (WHERE status='new')::int AS fresh, count(*)::int AS total FROM job_applications WHERE site_id = $1", S),
    one("SELECT count(*)::int AS total FROM pages WHERE site_id = $1", S),
    many("SELECT id, name, practice, service, created_at FROM leads WHERE site_id = $1 ORDER BY created_at DESC LIMIT 5", S),
    many("SELECT id, title, updated_at, source FROM posts WHERE site_id = $1 AND status='pending' ORDER BY updated_at DESC LIMIT 5", S),
    getAIConfig(),
    getSetting("tracking", site.id),
  ]);
  const ps = Object.fromEntries(posts.map((p) => [p.status, p.n]));
  const checks = [
    [!!ai.connected, "Claude AI connected", "/admin/settings"],
    [(ps.published || 0) > 0, "Blog posts imported or published", "/admin/import"],
    [jobs.total > 0, "Job postings added", "/admin/import"],
    [!!tracking.gtmId || !!tracking.ga4Id, "Analytics (GTM or GA4) set up", "/admin/settings"],
    [!!tracking.googleVerification, "Google Search Console verification tag", "/admin/settings"],
    [blobEnabled(), "Vercel Blob connected for image uploads", "/admin/settings"],
    [site.is_default ? process.env.SITE_INDEXABLE === "true" : site.status === "live" && site.domains?.length > 0, site.is_default ? "Site open to search engines (launch day only)" : "Site live on its own domain", isTeam(user) ? "/admin/sites" : "/admin/settings"],
  ].filter(([, label]) => site.is_default || !/Blog posts imported|Job postings/.test(label));
  return (
    <>
      <div className="a-head"><div><h1>Welcome, {user.name || user.email}</h1><p>Everything on <b>{site.name}</b>, in one place.</p></div>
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
