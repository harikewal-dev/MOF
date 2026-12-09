"use client";
import { useEffect, useState } from "react";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg } from "./ui";

const KIND = { same: ["ok", "Same URL"], redirect: ["warn", "301 redirect"], missing: ["err", "Missing"] };

/** Checks every address Google knows from the WordPress site against this site, and fixes gaps. */
export default function SeoMigration() {
  const [a, setA] = useState(null);
  const [wpUrl, setWpUrl] = useState("https://www.medicalofficeforce.com");
  const [busy, setBusy] = useState("");
  const [filter, setFilter] = useState("problems");
  const [msg, say] = useMsg();

  useEffect(() => { api("seo-migration").then((d) => setA(d.audit)).catch((e) => say("err", e.message)); }, []);

  async function run(action, label) {
    setBusy(action);
    say("info", label);
    try {
      const d = await api("seo-migration", { method: "POST", data: { action, wpUrl } });
      setA(d.audit);
      if (action === "copy-meta") say("ok", `Copied the WordPress title and description onto ${d.results?.[0]?.updated ?? 0} pages and posts.`);
      else if (action === "import-missing") say("ok", `Imported: ${(d.results || []).map((r) => `${r.slug} (${r.action})`).join(", ") || "nothing to import"}.`);
      else say("ok", "Check finished.");
    } catch (e) {
      say("err", e.message);
    } finally {
      setBusy("");
    }
  }

  const rows = (a?.rows || []).filter((r) =>
    filter === "all" ? true : filter === "problems" ? r.kind === "missing" || !r.titleMatches || !r.descriptionMatches : r.kind === filter
  );

  return (
    <>
      <h1>SEO migration check</h1>
      <p className="a-muted" style={{ maxWidth: 820 }}>
        Reads every address in the WordPress sitemaps (pages, blog posts, categories, authors) and checks that this site answers it at the
        <b> same URL</b> with the <b>same title and description</b> Google shows today. Run it again on launch day, just before the domain
        is switched, so posts published on WordPress in the meantime are brought over too.
      </p>
      <Msg msg={msg} />
      <div className="a-card" style={{ maxWidth: 820 }}>
        <Field label="WordPress site address" hint="(the live site, before the domain moves)"><input value={wpUrl} onChange={(e) => setWpUrl(e.target.value)} /></Field>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="a-btn primary" disabled={!!busy} onClick={() => run("audit", "Reading every WordPress page. This takes about a minute…")}>{busy === "audit" ? "Checking…" : a ? "Run the check again" : "Run the check"}</button>
          <button className="a-btn" disabled={!!busy || !a?.missing} onClick={() => run("import-missing", "Importing missing pages and posts from WordPress…")}>Import missing pages & posts{a?.missing ? ` (${a.missing})` : ""}</button>
          <button className="a-btn" disabled={!!busy || !a?.metaDifferent} onClick={() => run("copy-meta", "Copying titles and descriptions…")}>Use WordPress titles & descriptions{a?.metaDifferent ? ` (${a.metaDifferent})` : ""}</button>
        </div>
      </div>

      {a ? (
        <>
          <div className="a-grid a-g4" style={{ margin: "16px 0" }}>
            <div className="a-card"><b style={{ fontSize: "1.6rem" }}>{a.total}</b><div className="a-muted">WordPress addresses</div></div>
            <div className="a-card"><b style={{ fontSize: "1.6rem" }}>{a.same}</b><div className="a-muted">served at the same URL</div></div>
            <div className="a-card"><b style={{ fontSize: "1.6rem" }}>{a.redirect}</b><div className="a-muted">permanently redirected (301)</div></div>
            <div className="a-card"><b style={{ fontSize: "1.6rem", color: a.missing ? "#b42318" : undefined }}>{a.missing}</b><div className="a-muted">missing (would be 404)</div></div>
          </div>
          <p className="a-muted">Last checked {fmtDate(a.checkedAt)}. {a.metaDifferent} pages have a different title or description than on WordPress.</p>
          <div style={{ display: "flex", gap: 8, margin: "8px 0" }}>
            {[["problems", "Needs attention"], ["missing", "Missing"], ["redirect", "Redirected"], ["same", "Same URL"], ["all", "All"]].map(([k, l]) => (
              <button key={k} className={`a-btn ${filter === k ? "primary" : ""}`} onClick={() => setFilter(k)}>{l}</button>
            ))}
          </div>
          <div className="a-card" style={{ overflowX: "auto" }}>
            <table className="a-table">
              <thead><tr><th>WordPress address</th><th>On this site</th><th>Title (WordPress → here)</th><th>Description</th></tr></thead>
              <tbody>
                {rows.length ? rows.map((r) => (
                  <tr key={r.path}>
                    <td><a href={r.path} target="_blank" rel="noopener">{r.path}</a></td>
                    <td><span className={`a-badge ${KIND[r.kind][0]}`}>{KIND[r.kind][1]}</span>{r.target ? <div className="a-muted">→ {r.target}</div> : null}</td>
                    <td style={{ minWidth: 260 }}>{r.titleMatches ? <span className="a-muted">{r.oldTitle || r.newTitle || "—"}</span> : <><div>{r.oldTitle}</div><div className="a-muted">here: {r.newTitle || "(none)"}</div></>}</td>
                    <td style={{ minWidth: 260 }}>{r.descriptionMatches ? <span className="a-muted">{r.oldDescription ? "same" : "—"}</span> : <><div>{r.oldDescription}</div><div className="a-muted">here: {r.newDescription || "(none)"}</div></>}</td>
                  </tr>
                )) : <tr><td colSpan={4}>Nothing here. 🎉</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </>
  );
}
