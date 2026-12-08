"use client";
import { useState } from "react";
import { api } from "./api";
import { Msg, useMsg } from "./ui";

export default function Importer() {
  const [wpUrl, setWpUrl] = useState("https://www.medicalofficeforce.com");
  const [copyImages, setCopyImages] = useState(true);
  const [log, setLog] = useState([]);
  const [busy, setBusy] = useState("");
  const [wpPages, setWpPages] = useState(null);
  const [pick, setPick] = useState({});
  const [msg, say] = useMsg();
  const add = (line) => setLog((l) => [line, ...l].slice(0, 300));

  async function posts() {
    setBusy("posts"); say("info", "Importing posts in batches of 10. Keep this tab open.");
    let page = 1, imported = 0;
    try {
      for (;;) {
        const out = await api("import/posts", { method: "POST", data: { wpUrl, page, copyImages } });
        out.results.forEach((r) => add(`Post ${r.slug}: ${r.action}`));
        imported += out.results.length;
        add(`— batch ${page} of ${out.totalPages} done (${imported} of ${out.total})`);
        if (out.done) break;
        page++;
      }
      say("ok", `Done. ${imported} posts processed. Each old address /post-slug now redirects to /blog/post-slug.`);
    } catch (e) { say("err", `Stopped at batch ${page}: ${e.message}. Click again to retry; finished posts are kept.`); } finally { setBusy(""); }
  }
  async function jobs() {
    setBusy("jobs"); say();
    try { const out = await api("import/jobs", { method: "POST", data: { wpUrl } }); out.results.forEach((r) => add(`Job ${r.slug}: ${r.action}`)); say("ok", `${out.results.length} job openings processed. Add department and location in Job postings.`); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function listPages() {
    setBusy("list"); say();
    try {
      const { pages } = await api(`import/pages?wpUrl=${encodeURIComponent(wpUrl)}`);
      setWpPages(pages);
      const legal = /policy|terms|agreement|disclaimer|notice|conditions|license/i;
      setPick(Object.fromEntries(pages.filter((p) => !p.exists && legal.test(p.slug)).map((p) => [p.id, true])));
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function importPages() {
    const ids = Object.keys(pick).filter((k) => pick[k]);
    if (!ids.length) return;
    setBusy("pages"); say();
    try { const out = await api("import/pages", { method: "POST", data: { wpUrl, ids } }); out.results.forEach((r) => add(`Page ${r.slug}: ${r.action}`)); say("ok", "Pages imported. Review each one under Pages."); listPages(); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function mirror() {
    setBusy("mirror"); say("info", "Copying images from WordPress to Vercel Blob…");
    try { const out = await api("import/mirror", { method: "POST" }); say("ok", `Updated ${out.pages} pages and ${out.posts} posts. ${out.postsRemaining ? `${out.postsRemaining} posts still use WordPress images: click again.` : "No WordPress images left."}`); } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }

  return (
    <>
      <div className="a-head"><div><h1>Import from WordPress</h1><p>Pulls content from the live WordPress site through its public REST API. No WordPress password is needed.</p></div></div>
      <Msg msg={msg} />
      <div className="a-card">
        <div className="a-field"><label>WordPress site address</label><input value={wpUrl} onChange={(e) => setWpUrl(e.target.value)} /></div>
        <label><input type="checkbox" checked={copyImages} onChange={(e) => setCopyImages(e.target.checked)} /> Copy images to this site (needs Vercel Blob). Without this, images keep loading from WordPress and break when the domain moves.</label>
      </div>
      <div className="a-grid a-g3">
        <div className="a-card"><h2>1. Blog posts</h2><p className="a-muted">All published posts with categories, author, featured image and Yoast SEO title and description. Creates a 301 from each old address.</p><button className="a-btn primary" disabled={!!busy} onClick={posts}>{busy === "posts" ? "Importing…" : "Import blog posts"}</button></div>
        <div className="a-card"><h2>2. Job openings</h2><p className="a-muted">All openings from the WP Job Openings plugin, imported as Open at the same /jobs/ addresses.</p><button className="a-btn primary" disabled={!!busy} onClick={jobs}>{busy === "jobs" ? "Importing…" : "Import jobs"}</button></div>
        <div className="a-card"><h2>3. Other pages</h2><p className="a-muted">Pick WordPress pages to bring over, such as the legal pages. Pages that already exist here are skipped.</p><button className="a-btn primary" disabled={!!busy} onClick={listPages}>{busy === "list" ? "Loading…" : "List WordPress pages"}</button></div>
      </div>
      {wpPages ? (
        <div className="a-card">
          <div className="a-row" style={{ justifyContent: "space-between" }}><h3>WordPress pages ({wpPages.length})</h3><button className="a-btn green" disabled={!!busy} onClick={importPages}>{busy === "pages" ? "Importing…" : `Import ${Object.values(pick).filter(Boolean).length} selected`}</button></div>
          <table className="a-table"><tbody>
            {wpPages.map((p) => (
              <tr key={p.id}><td style={{ width: 30 }}><input type="checkbox" disabled={p.exists} checked={!!pick[p.id]} onChange={(e) => setPick({ ...pick, [p.id]: e.target.checked })} /></td><td><b>{p.title}</b><div className="a-muted">/{p.slug}</div></td><td>{p.exists ? <span className="a-badge published">already here</span> : null}</td></tr>
            ))}
          </tbody></table>
        </div>
      ) : null}
      <div className="a-card"><h2>4. Move remaining WordPress images</h2><p className="a-muted">Copies logos and images still loading from medicalofficeforce.com/wp-content into Vercel Blob, and updates pages, posts and menus. Run before switching the domain.</p><button className="a-btn" disabled={!!busy} onClick={mirror}>{busy === "mirror" ? "Copying…" : "Copy WordPress images"}</button></div>
      {log.length ? <div className="a-card"><h3>Log</h3><pre style={{ maxHeight: 300, overflow: "auto", fontSize: 12, margin: 0 }}>{log.join("\n")}</pre></div> : null}
    </>
  );
}
