"use client";
import { useEffect, useMemo, useState } from "react";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg, Tabs, Badge } from "./ui";
import { viewUrl } from "./siteLink";
import { pageQuality } from "./pageQuality";

const DEVICES = [["desktop", "Desktop", "100%"], ["tablet", "Tablet", "820px"], ["phone", "Phone", "390px"]];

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
  const [device, setDevice] = useState("desktop");
  const [quality, setQuality] = useState(null);
  const [review, setReview] = useState(null);
  const [aiApplied, setAiApplied] = useState(false);
  const [signNote, setSignNote] = useState("");
  const [signCheck, setSignCheck] = useState(false);
  useEffect(() => { api("design").then((d) => { setTheme(d.theme); setSiteId(d.site.id); }).catch(() => {}); }, []);

  async function load() {
    const d = await api(`pages/${id}`);
    // Changes waiting for a clinician's sign-off are what the editor works on; the live page still shows d.page.html.
    setPage(d.page); setVersions(d.versions); setHtml(d.page.pending_html ?? d.page.html); setDirty(false);
    setReview(d.review); setAiApplied(false); setSignCheck(false); setSignNote("");
  }
  useEffect(() => { load().catch((e) => say("err", e.message)); }, [id]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k) => (e) => { setPage({ ...page, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }); setDirty(true); };
  const css = page?.page_css ? `<style>${String(page.page_css).replace(/<\/style/gi, "")}</style>` : "";
  const doc = useMemo(() => previewDoc(css + (tab === "proposal" ? ai.proposal : html), theme, siteId), [html, tab, ai.proposal, theme, siteId, css]);
  // Quality score follows the editor, a moment after typing stops.
  useEffect(() => { if (!page) return; const t = setTimeout(() => setQuality(pageQuality(page, tab === "proposal" ? ai.proposal : html)), 400); return () => clearTimeout(t); }, [page, html, tab, ai.proposal]);

  async function duplicate() {
    if (dirty && !confirm("You have unsaved changes. The copy is made from the last saved version. Continue?")) return;
    try { const { id: copy } = await api("pages", { method: "POST", data: { duplicateOf: id } }); window.location.href = `/admin/pages/${copy}`; } catch (e) { say("err", e.message); }
  }

  async function save(note, extra = {}) {
    setBusy(extra.signoff ? "sign" : "save"); say();
    try {
      const out = await api(`pages/${id}`, { method: "PUT", data: { ...page, html, note: note || "Before edit", ai_applied: aiApplied, ...extra } });
      const moved = out.slug !== page.slug ? ` The page moved to /${out.slug} and the old address redirects there.` : "";
      if (out.waitingOnLivePage) say("info", `Saved. Claude's changes are waiting for a clinician reviewer's sign-off; the live page shows the previous version until then.${moved}`);
      else if (out.held) say("info", `Saved as a draft. A clinician reviewer must sign off before this page can go live.${moved}`);
      else say("ok", (extra.signoff ? "Signed off and live." : "Saved and live.") + moved);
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
          {review?.waiting && !dirty ? <span className="a-badge warn">Waiting for clinician sign-off</span> : null}
          <button className="a-btn primary" disabled={!!busy} onClick={() => save()}>{busy === "save" ? "Saving…" : "Save & publish"}</button>
        </div>
      </div>
      <Msg msg={msg} />
      <div className="a-editor">
        <div>
          <Tabs value={tab} onChange={setTab} tabs={[["preview", "Preview"], ["html", "HTML"], ["split", "Side by side"], ...(ai.proposal ? [["proposal", "Claude's proposal"]] : []), ["seo", "SEO & settings"], ["history", `History (${versions.length})`]]} />
          {tab === "preview" || tab === "proposal" ? (
            <>
              {tab === "proposal" ? (
                <div className="a-msg info">
                  <b>Claude's proposal — not saved yet.</b>
                  {ai.summary ? <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{ai.summary}</div> : null}
                  <div className="a-row" style={{ marginTop: 8 }}>
                    <button className="a-btn green sm" onClick={() => { setHtml(ai.proposal); setDirty(true); setAiApplied(true); setTab("preview"); say("ok", review?.required ? "Applied to the editor. Because Claude wrote it, a clinician reviewer signs it off before it goes live." : "Applied to the editor. Click Save & publish to make it live."); }}>Apply to editor</button>
                    <button className="a-btn sm" onClick={() => { setAi({ ...ai, proposal: "", summary: "" }); setTab("preview"); }}>Discard</button>
                  </div>
                </div>
              ) : null}
              <div className="a-row" style={{ justifyContent: "flex-end", gap: 6, margin: "0 0 8px" }} role="group" aria-label="Preview size">
                {DEVICES.map(([k, label]) => <button key={k} className={`a-btn sm${device === k ? " primary" : ""}`} aria-pressed={device === k} onClick={() => setDevice(k)}>{label}</button>)}
              </div>
              <div style={{ background: device === "desktop" ? "transparent" : "#E2E8F0", borderRadius: 12, padding: device === "desktop" ? 0 : 14 }}>
                <iframe className="a-preview" title="Page preview" srcDoc={doc} sandbox="allow-same-origin allow-popups" style={{ width: DEVICES.find((d) => d[0] === device)[2], maxWidth: "100%", display: "block", margin: "0 auto", background: "#fff" }} />
              </div>
            </>
          ) : null}
          {tab === "split" ? (
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
              <textarea className="a-in a-code" style={{ height: "72vh" }} spellCheck={false} value={html} onChange={(e) => { setHtml(e.target.value); setDirty(true); }} aria-label="Page HTML" />
              <iframe className="a-preview" title="Live preview" srcDoc={doc} sandbox="allow-same-origin allow-popups" style={{ height: "72vh" }} />
            </div>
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
              <div style={{ margin: "14px 0", padding: 14, border: "1px solid #E2E8F0", borderRadius: 10, background: "#fff" }}>
                <div className="a-muted" style={{ fontSize: 12, marginBottom: 4 }}>Google preview</div>
                <div style={{ fontSize: 13, color: "#202124" }}>{(viewUrl(path).replace(/^https?:\/\//, "").replace(/\/$/, "") || "").replace(/\//g, " › ")}</div>
                <div style={{ fontSize: 18, color: "#1A0DAB", lineHeight: 1.3, margin: "3px 0" }}>{(page.meta_title || page.title || "").slice(0, 62)}{(page.meta_title || page.title || "").length > 62 ? "…" : ""}</div>
                <div style={{ fontSize: 13, color: "#4D5156", lineHeight: 1.45 }}>{(page.meta_description || "Add a meta description: Google may otherwise pick any text from the page.").slice(0, 160)}{(page.meta_description || "").length > 160 ? "…" : ""}</div>
              </div>
              <Field label="Focus keyword" hint="(the main phrase people search for; checked in the quality score)"><input value={page.focus_keyword || ""} onChange={set("focus_keyword")} placeholder="for example: cardiology billing services" /></Field>
              <Field label="Canonical address" hint="(optional; only when this page copies another one. https://… or /path/)"><input value={page.canonical_url || ""} onChange={set("canonical_url")} placeholder="Empty = this page's own address" /></Field>
              <Field label="Page CSS" hint="(this page only; CSS rules without <style> tags)"><textarea className="a-code" rows={6} spellCheck={false} value={page.page_css || ""} onChange={set("page_css")} placeholder=".page-hero h1 { letter-spacing: -0.5px; }" /></Field>
              <Field label="Structured data (JSON-LD)" hint="(optional; schema.org JSON for rich results, e.g. Service, MedicalClinic, FAQPage)"><textarea className="a-code" rows={6} spellCheck={false} value={page.head_html || ""} onChange={set("head_html")} placeholder={'{\n  "@context": "https://schema.org",\n  "@type": "Service",\n  "name": "…"\n}'} /></Field>
              <hr style={{ margin: "16px 0", border: 0, borderTop: "1px solid #E2E8F0" }} />
              <div className="a-row" style={{ gap: 8 }}><button className="a-btn" onClick={duplicate}>Duplicate page</button><button className="a-btn danger" onClick={remove}>Delete page</button></div>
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
          {review?.required && (review.ai || aiApplied) ? (
            <div className="a-card" style={{ borderColor: review.signedOff && !dirty ? "#86EFAC" : "#FCD34D", background: review.signedOff && !dirty ? "#F0FDF4" : "#FFFBEB" }}>
              <h3 style={{ marginTop: 0 }}>Clinician review</h3>
              {review.signedOff && !dirty ? (
                <p style={{ margin: "0 0 8px", fontSize: 13.5 }}>✓ Signed off by <b>{review.reviewedBy}</b> on {fmtDate(review.reviewedAt)}.{review.note ? <><br /><span className="a-muted">“{review.note}”</span></> : null}</p>
              ) : (
                <p style={{ margin: "0 0 8px", fontSize: 13.5 }}>Claude wrote or changed this page, so a clinician reviewer signs off this exact version before it goes live.{review.waiting ? <><br /><b>The live page still shows the previous version.</b></> : null}{review.reviewedBy && !review.signedOff ? <><br /><span className="a-muted">Last sign-off ({review.reviewedBy}) was for an earlier version.</span></> : null}</p>
              )}
              {review.canSignOff && !(review.signedOff && !dirty) ? (
                <>
                  <textarea className="a-in" rows={2} placeholder="Note (optional), e.g. Checked clinical statements and dosing references" value={signNote} onChange={(e) => setSignNote(e.target.value)} style={{ marginBottom: 6 }} />
                  <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontWeight: 400, fontSize: 13 }}><input type="checkbox" checked={signCheck} onChange={(e) => setSignCheck(e.target.checked)} style={{ marginTop: 3 }} /> I reviewed the medical content of this page as it is shown in the editor.</label>
                  <button className="a-btn green" style={{ width: "100%", marginTop: 8 }} disabled={!signCheck || !!busy} onClick={() => save("Before clinician sign-off", { signoff: true, review_note: signNote, status: "published" })}>{busy === "sign" ? "Signing off…" : "Sign off & publish"}</button>
                </>
              ) : !review.canSignOff && !(review.signedOff && !dirty) ? <p className="a-muted" style={{ margin: 0, fontSize: 13 }}>Save your changes, then ask a clinician reviewer to open this page and sign off. Reviewers are chosen under Users.</p> : null}
              {review.waiting ? <button className="a-btn sm" style={{ marginTop: 8 }} disabled={!!busy} onClick={() => confirm("Discard the changes waiting for sign-off? The live version stays as it is.") && save("Discarded waiting changes", { discardPending: true, html: page.html })}>Discard waiting changes</button> : null}
            </div>
          ) : null}
          <div className="a-card a-ai">
            <h2>✦ Ask Claude to change this page</h2>
            <p className="a-muted" style={{ marginTop: 0, fontSize: ".85rem" }}>Claude proposes a new version. Nothing goes live until you apply it and save.</p>
            <textarea className="a-in" rows={5} placeholder="For example: add a section comparing in-house billing with MOF, using the existing card style" value={ai.instruction} onChange={(e) => setAi({ ...ai, instruction: e.target.value })} />
            <button className="a-btn ai" style={{ width: "100%", marginTop: 8 }} disabled={busy === "ai"} onClick={() => askClaude()}>{busy === "ai" ? "Claude is working…" : "Suggest changes"}</button>
            <div style={{ marginTop: 12 }}>
              {QUICK.map((q) => <button key={q} className="a-btn sm" style={{ margin: "0 6px 6px 0" }} disabled={busy === "ai"} onClick={() => askClaude(q)}>{q}</button>)}
            </div>
          </div>
          {quality ? (
            <div className="a-card">
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 8 }}>
                <span style={{ display: "grid", placeItems: "center", width: 52, height: 52, borderRadius: "50%", fontWeight: 700, fontSize: 18, color: "#fff", background: quality.score >= 80 ? "#15803D" : quality.score >= 60 ? "#B45309" : "#B91C1C" }}>{quality.score}</span>
                <div><h3 style={{ margin: 0 }}>SEO & quality score</h3><div className="a-muted" style={{ fontSize: 12.5 }}>{quality.words} words{quality.grade !== null ? ` · reading grade ${quality.grade.toFixed(1)}` : ""}{tab === "proposal" ? " · Claude's proposal" : ""}</div></div>
              </div>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, fontSize: 13 }}>
                {quality.checks.map((c) => (
                  <li key={c.id} style={{ display: "grid", gridTemplateColumns: "18px 1fr", gap: 6, padding: "5px 0", borderTop: "1px solid #F1F5F9" }}>
                    <span aria-hidden="true" style={{ color: c.state === "ok" ? "#15803D" : c.state === "warn" ? "#B45309" : "#B91C1C", fontWeight: 700 }}>{c.state === "ok" ? "✓" : c.state === "warn" ? "!" : "✕"}</span>
                    <span><b style={{ fontWeight: 600 }}>{c.label}</b><span className="sr-only"> ({c.state === "ok" ? "passed" : c.state === "warn" ? "could be better" : "needs fixing"})</span><br /><span className="a-muted">{c.detail}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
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
