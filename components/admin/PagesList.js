"use client";
import { viewUrl } from "./siteLink";
import { useEffect, useMemo, useState } from "react";
import { api, fmtDate } from "./api";
import { Badge, Field, Msg, useMsg } from "./ui";
import { previewDoc } from "./PageEditor";

const EXAMPLES = [
  "A page about our cardiology billing service for independent cardiology practices, with an FAQ and a button to book a demo",
  "A location page for practices in Atlanta, GA explaining our RCM and AI receptionist services",
  "A page explaining remote patient monitoring to practice owners: how it works, who qualifies, and how billing works",
];

export default function PagesList() {
  const [pages, setPages] = useState(null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("address");
  const [aiOpen, setAiOpen] = useState(false);
  const [msg, say] = useMsg();
  const load = () => api("pages").then((d) => setPages(d.pages)).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);

  async function create() {
    const title = prompt("Page title");
    if (!title) return;
    try { const { id } = await api("pages", { method: "POST", data: { title } }); window.location.href = `/admin/pages/${id}`; } catch (e) { say("err", e.message); }
  }
  async function duplicate(p) {
    try { const { id } = await api("pages", { method: "POST", data: { duplicateOf: p.id } }); window.location.href = `/admin/pages/${id}`; } catch (e) { say("err", e.message); }
  }

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    const out = (pages || []).filter((p) => (!t || (p.title + " " + p.slug).toLowerCase().includes(t)) && (status === "all" || (status === "noindex" ? p.noindex : p.status === status)));
    const by = { address: (a, b) => (a.slug === "home" ? -1 : b.slug === "home" ? 1 : a.slug.localeCompare(b.slug)), title: (a, b) => a.title.localeCompare(b.title), updated: (a, b) => new Date(b.updated_at) - new Date(a.updated_at) }[sort];
    return out.sort(by);
  }, [pages, q, status, sort]);
  const counts = useMemo(() => ({ all: pages?.length || 0, published: (pages || []).filter((p) => p.status === "published").length, draft: (pages || []).filter((p) => p.status === "draft").length, noindex: (pages || []).filter((p) => p.noindex).length }), [pages]);

  return (
    <>
      <div className="a-head">
        <div><h1>Pages</h1><p>Every page of the website. Open one to edit it by hand or ask Claude to change it.</p></div>
        <div className="a-row" style={{ gap: 8 }}><button className="a-btn ai" onClick={() => setAiOpen(true)}>✦ New page with AI</button><button className="a-btn primary" onClick={create}>New blank page</button></div>
      </div>
      <Msg msg={msg} />
      <div className="a-row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
        <input className="a-in" type="search" placeholder="Search pages…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 300 }} aria-label="Search pages" />
        <select className="a-in" style={{ width: "auto" }} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="all">All ({counts.all})</option><option value="published">Published ({counts.published})</option><option value="draft">Drafts ({counts.draft})</option><option value="noindex">Hidden from search ({counts.noindex})</option>
        </select>
        <select className="a-in" style={{ width: "auto" }} value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          <option value="address">Sort: address</option><option value="title">Sort: title</option><option value="updated">Sort: recently updated</option>
        </select>
        <span className="a-muted" style={{ fontSize: 13 }}>{list.length} shown</span>
      </div>
      {!pages ? <p>Loading…</p> : (
        <table className="a-table"><thead><tr><th>Page</th><th>Address</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>
          {list.map((p) => (
            <tr key={p.id}>
              <td><a href={`/admin/pages/${p.id}`}><b>{p.title}</b></a></td>
              <td><a href={viewUrl(p.slug === "home" ? "/" : `/${p.slug}/`)} target="_blank" rel="noopener">{p.slug === "home" ? "/" : `/${p.slug}/`}</a></td>
              <td><Badge v={p.status} /> {p.noindex ? <span className="a-badge">noindex</span> : null} {p.source === "wordpress" ? <Badge v="wordpress" /> : null} {p.source === "ai" ? <span className="a-badge">AI draft</span> : null}</td>
              <td className="a-muted">{fmtDate(p.updated_at)}{p.updated_by ? ` · ${p.updated_by}` : ""}</td>
              <td><button className="a-btn sm" onClick={() => duplicate(p)} title="Make a draft copy of this page">Duplicate</button></td>
            </tr>
          ))}
          {!list.length ? <tr><td colSpan={5} className="a-muted">No pages match.</td></tr> : null}
        </tbody></table>
      )}
      {aiOpen ? <AiNewPage onClose={() => setAiOpen(false)} /> : null}
    </>
  );
}

/** Describe a page → Claude drafts it in the site's design → review → saved as a hidden draft. */
function AiNewPage({ onClose }) {
  const [desc, setDesc] = useState("");
  const [facts, setFacts] = useState("");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState("");
  const [theme, setTheme] = useState(null);
  const [siteId, setSiteId] = useState(null);
  const [msg, say] = useMsg();
  useEffect(() => { api("design").then((d) => { setTheme(d.theme); setSiteId(d.site.id); }).catch(() => {}); }, []);
  useEffect(() => { const k = (e) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);

  async function generate() {
    setBusy("ai"); say("info", "Claude is writing the page. This can take up to a minute…");
    try { const d = await api("ai/page-new", { method: "POST", data: { description: desc, facts } }); setDraft(d); say(); }
    catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function save() {
    setBusy("save");
    try {
      const { id } = await api("pages", { method: "POST", data: { title: draft.title, slug: draft.slug, meta_title: draft.meta_title, meta_description: draft.meta_description, focus_keyword: draft.focus_keyword, html: draft.html, source: "ai" } });
      window.location.href = `/admin/pages/${id}`;
    } catch (e) { say("err", e.message); setBusy(""); }
  }

  return (
    <div className="a-modal" role="dialog" aria-modal="true" aria-label="New page with AI" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="a-card" style={{ maxWidth: draft ? 1100 : 680, width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}><h2 style={{ margin: 0 }}>✦ New page with AI</h2><button className="a-btn sm" disabled={!!busy} onClick={onClose}>Close</button></div>
        <Msg msg={msg} />
        {!draft ? (
          <>
            <p className="a-muted">Describe the page the way you would explain it to a colleague: who it's for, what it should cover and what visitors should do next. Claude writes it in this website's design. Nothing is published: it is saved as a hidden draft for you to check.</p>
            <Field label="Describe the page"><textarea rows={5} autoFocus value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={EXAMPLES[0]} /></Field>
            <p style={{ margin: "0 0 10px" }}>{EXAMPLES.map((x) => <button key={x} className="a-btn sm" style={{ margin: "0 6px 6px 0", textAlign: "left" }} onClick={() => setDesc(x)}>{x.length > 70 ? x.slice(0, 68) + "…" : x}</button>)}</p>
            <Field label="Approved facts (optional)" hint="(prices, numbers, names, addresses Claude may use; it never invents them)"><textarea rows={3} value={facts} onChange={(e) => setFacts(e.target.value)} placeholder="for example: Free 30-minute demo. BAA signed before we start. Billing from 2.99% of collections." /></Field>
            <p className="a-muted" style={{ fontSize: 12.5 }}>Don't include patient information.</p>
            <button className="a-btn ai" disabled={busy === "ai" || desc.trim().length < 15} onClick={generate}>{busy === "ai" ? "Claude is writing…" : "Write the page"}</button>
          </>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 300px", gap: 16 }}>
            <iframe className="a-preview" title="Draft preview" srcDoc={previewDoc(draft.html, theme, siteId)} sandbox="allow-same-origin" style={{ height: "62vh" }} />
            <div>
              <Field label="Page name"><input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
              <Field label="Address"><input value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} /></Field>
              <Field label="SEO title" hint={`${draft.meta_title.length}/60`}><input value={draft.meta_title} onChange={(e) => setDraft({ ...draft, meta_title: e.target.value })} /></Field>
              <Field label="Meta description" hint={`${draft.meta_description.length}/160`}><textarea rows={3} value={draft.meta_description} onChange={(e) => setDraft({ ...draft, meta_description: e.target.value })} /></Field>
              {draft.summary ? <div className="a-msg info" style={{ whiteSpace: "pre-wrap", fontSize: 13 }}>{draft.summary}</div> : null}
              <p className="a-muted" style={{ fontSize: 12.5 }}>Look for [Add: …] notes and fill them in before publishing.</p>
              <div className="a-row" style={{ gap: 8 }}>
                <button className="a-btn primary" disabled={!!busy} onClick={save}>{busy === "save" ? "Saving…" : "Save as draft & open"}</button>
                <button className="a-btn" disabled={!!busy} onClick={() => setDraft(null)}>Start over</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
