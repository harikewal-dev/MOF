"use client";
import { useEffect, useMemo, useState } from "react";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg, Tabs, Badge } from "./ui";
import { viewUrl } from "./siteLink";

const QUICK = [
  "Make the text simpler and easier to read",
  "Tighten the hero: shorter headline and one-sentence lead",
  "Add three FAQ questions practice owners ask about this service",
  "Add a call-to-action section at the end linking to /request-a-demo/",
  "Fix spacing and alignment so cards line up evenly",
];

/** Preview document for the editor: the MOF stylesheet, or the site's own design (header, footer and CSS). */
export function previewDoc(html, theme, siteId) {
  if (theme?.mode === "snapshot") {
    // An imported page is a complete document; its files are loaded through the site's asset address.
    return String(html)
      .replace(/(["'(\s,=])\/(wp-content|wp-includes)\//g, `$1/api/site-asset/${siteId}/$2/`)
      .replace(/<head([^>]*)>/i, `<head$1><style>.elementor-invisible{visibility:visible!important;opacity:1!important}</style>`);
  }
  if (theme?.mode === "custom") {
    const strip = (s) => String(s || "").replace(/<script\b[\s\S]*?<\/script>/gi, "");
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="/assets/base.css">${/^https:\/\//.test(theme.fontsHref || "") ? `<link rel="stylesheet" href="${theme.fontsHref}">` : ""}
<style>${String(theme.css || "").replace(/<\/style/gi, "")}</style><base target="_blank"></head>
<body>${strip(theme.headerHtml)}<main id="main">${html}</main>${strip(theme.footerHtml)}</body></html>`;
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700&display=swap">
<link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/cms.css"><base target="_blank"></head>
<body><main id="main">${html}</main></body></html>`;
}

export default function PageEditor({ id }) {
  const [page, setPage] = useState(null);
  const [versions, setVersions] = useState([]);
  const [html, setHtml] = useState("");
  const [tab, setTab] = useState("preview");
  const [dirty, setDirty] = useState(false);
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState("");
  const [ai, setAi] = useState({ instruction: "", proposal: "", summary: "" });
  const [theme, setTheme] = useState(null);
  const [siteId, setSiteId] = useState(null);
  useEffect(() => { api("design").then((d) => { setTheme(d.theme); setSiteId(d.site.id); }).catch(() => {}); }, []);

  async function load() {
    const d = await api(`pages/${id}`);
    setPage(d.page); setVersions(d.versions); setHtml(d.page.html); setDirty(false);
  }
  useEffect(() => { load().catch((e) => say("err", e.message)); }, [id]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k) => (e) => { setPage({ ...page, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }); setDirty(true); };
  const doc = useMemo(() => previewDoc(tab === "proposal" ? ai.proposal : html, theme, siteId), [html, tab, ai.proposal, theme, siteId]);

  async function save(note) {
    setBusy("save"); say();
    try {
      const out = await api(`pages/${id}`, { method: "PUT", data: { ...page, html, note: note || "Before edit" } });
      say("ok", out.slug !== page.slug ? `Saved. The page moved to /${out.slug} and the old address redirects there.` : "Saved and live.");
      await load();
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }

  async function askClaude(instruction) {
    const text = (instruction ?? ai.instruction).trim();
    if (!text) return;
    setBusy("ai"); say("info", "Claude is editing the page. Large pages can take up to a minute…");
    try {
      const out = await api("ai/page-edit", { method: "POST", data: { html, instruction: text, slug: page.slug } });
      setAi({ instruction: text, proposal: out.html, summary: out.summary });
      setTab("proposal");
      say("ok", "Claude's proposal is ready. Review it, then apply it to the editor and save.");
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }

  async function restore(v) {
    if (!confirm("Restore this version? The current version is kept in history.")) return;
    try { await api(`pages/${id}/restore`, { method: "POST", data: { versionId: v.id } }); say("ok", "Version restored."); await load(); } catch (e) { say("err", e.message); }
  }
  async function remove() {
    if (!confirm("Delete this page permanently? Visitors will get a 404 unless you add a redirect.")) return;
    try { await api(`pages/${id}`, { method: "DELETE" }); window.location.href = "/admin/pages"; } catch (e) { say("err", e.message); }
  }

  if (!page) return <><Msg msg={msg} /><p>Loading…</p></>;
  const path = page.slug === "home" ? "/" : `/${page.slug}/`;
  const href = viewUrl(path);
  return (
    <>
      <div className="a-head">
        <div><a href="/admin/pages">← Pages</a><h1>{page.title}</h1><p><a href={href} target="_blank" rel="noopener">{path}</a> · <Badge v={page.status} /> · updated {fmtDate(page.updated_at)}</p></div>
        <div className="a-row">
          {dirty ? <span className="a-badge pending">Unsaved changes</span> : null}
          <button className="a-btn primary" disabled={!!busy} onClick={() => save()}>{busy === "save" ? "Saving…" : "Save & publish"}</button>
        </div>
      </div>
      <Msg msg={msg} />
      <div className="a-editor">
        <div>
          <Tabs value={tab} onChange={setTab} tabs={[["preview", "Preview"], ["html", "HTML"], ...(ai.proposal ? [["proposal", "Claude's proposal"]] : []), ["seo", "SEO & settings"], ["history", `History (${versions.length})`]]} />
          {tab === "preview" || tab === "proposal" ? (
            <>
              {tab === "proposal" ? (
                <div className="a-msg info">
                  <b>Claude's proposal — not saved yet.</b>
                  {ai.summary ? <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{ai.summary}</div> : null}
                  <div className="a-row" style={{ marginTop: 8 }}>
                    <button className="a-btn green sm" onClick={() => { setHtml(ai.proposal); setDirty(true); setTab("preview"); say("ok", "Applied to the editor. Click Save & publish to make it live."); }}>Apply to editor</button>
                    <button className="a-btn sm" onClick={() => { setAi({ ...ai, proposal: "", summary: "" }); setTab("preview"); }}>Discard</button>
                  </div>
                </div>
              ) : null}
              <iframe className="a-preview" title="Page preview" srcDoc={doc} sandbox="allow-same-origin allow-popups" />
            </>
          ) : null}
          {tab === "html" ? (
            <textarea className="a-in a-code" style={{ height: "72vh" }} spellCheck={false} value={html} onChange={(e) => { setHtml(e.target.value); setDirty(true); }} />
          ) : null}
          {tab === "seo" ? (
            <div className="a-card">
              <Field label="Page name (dashboard)"><input value={page.title} onChange={set("title")} /></Field>
              <Field label="URL slug" hint={["home", "404", "book-demo"].includes(page.slug) ? "(fixed for this page)" : "(changing it adds a redirect from the old address)"}><input value={page.slug} onChange={set("slug")} disabled={["home", "404", "book-demo"].includes(page.slug)} /></Field>
              <Field label="SEO title" hint={`${(page.meta_title || "").length}/60`}><input value={page.meta_title} onChange={set("meta_title")} /></Field>
              <Field label="Meta description" hint={`${(page.meta_description || "").length}/160`}><textarea rows={3} value={page.meta_description} onChange={set("meta_description")} /></Field>
              <Field label="Status"><select value={page.status} onChange={set("status")}><option value="published">Published</option><option value="draft">Draft (hidden from visitors)</option></select></Field>
              <label><input type="checkbox" checked={!!page.noindex} onChange={set("noindex")} /> Hide from search engines (noindex)</label>
              <hr style={{ margin: "16px 0", border: 0, borderTop: "1px solid #E2E8F0" }} />
              <button className="a-btn danger" onClick={remove}>Delete page</button>
            </div>
          ) : null}
          {tab === "history" ? (
            <table className="a-table"><thead><tr><th>Saved</th><th>By</th><th>Note</th><th></th></tr></thead><tbody>
              {versions.map((v) => <tr key={v.id}><td>{fmtDate(v.created_at)}</td><td>{v.created_by}</td><td>{v.note}</td><td><button className="a-btn sm" onClick={() => restore(v)}>Restore</button></td></tr>)}
              {!versions.length ? <tr><td colSpan={4} className="a-muted">No earlier versions yet. Each save keeps the previous version here.</td></tr> : null}
            </tbody></table>
          ) : null}
        </div>
        <div>
          <div className="a-card a-ai">
            <h2>✦ Ask Claude to change this page</h2>
            <p className="a-muted" style={{ marginTop: 0, fontSize: ".85rem" }}>Claude proposes a new version. Nothing goes live until you apply it and save.</p>
            <textarea className="a-in" rows={5} placeholder="For example: add a section comparing in-house billing with MOF, using the existing card style" value={ai.instruction} onChange={(e) => setAi({ ...ai, instruction: e.target.value })} />
            <button className="a-btn ai" style={{ width: "100%", marginTop: 8 }} disabled={busy === "ai"} onClick={() => askClaude()}>{busy === "ai" ? "Claude is working…" : "Suggest changes"}</button>
            <div style={{ marginTop: 12 }}>
              {QUICK.map((q) => <button key={q} className="a-btn sm" style={{ margin: "0 6px 6px 0" }} disabled={busy === "ai"} onClick={() => askClaude(q)}>{q}</button>)}
            </div>
          </div>
          <div className="a-card">
            <h3>Tips</h3>
            <ul className="a-muted" style={{ paddingLeft: 18, fontSize: ".85rem", margin: 0 }}>
              <li>Every save keeps the previous version in History.</li>
              <li>Scripts are removed from page HTML for safety. Add tracking tags in Settings instead.</li>
              <li>Check any figures or claims Claude adds before saving.</li>
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
