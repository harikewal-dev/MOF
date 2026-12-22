"use client";
import { viewUrl } from "./siteLink";
import { useEffect, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg, Tabs, Badge, ImageField } from "./ui";

function toLocalInput(d) {
  const x = new Date(d);
  return new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const CATEGORIES = ["RCM", "RPM", "CCM", "RTM", "AI", "CMS", "Practice Management"];

function articleDoc(title, html) {
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Poppins:wght@500;600;700&display=swap"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/cms.css"><base target="_blank"></head><body style="padding:24px"><h1 style="font-size:2rem;max-width:820px">${title.replace(/</g, "&lt;")}</h1><div class="prose">${html}</div></body></html>`;
}

export default function PostEditor({ id, canPublish }) {
  const [p, setP] = useState(null);
  const [tab, setTab] = useState("write");
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState("");
  const [dirty, setDirty] = useState(false);
  const [ai, setAi] = useState({ instruction: "", proposal: "", summary: "" });
  const ta = useRef(null);
  const [review, setReview] = useState(null);
  const [aiApplied, setAiApplied] = useState(false);
  const [signCheck, setSignCheck] = useState(false);
  const [signNote, setSignNote] = useState("");

  async function load() {
    const { post, review: rv } = await api(`posts/${id}`);
    setReview(rv); setAiApplied(false); setSignCheck(false); setSignNote("");
    setP({ ...post, categories: post.categories || [], tags: (post.tags || []).join(", "), published_at: post.published_at ? toLocalInput(post.published_at) : "" });
    setDirty(false);
  }
  useEffect(() => {
    load().then(() => { if (new URLSearchParams(location.search).get("generated")) say("ok", "Claude's draft is ready. Check every fact, add a featured image, then submit it for review."); }).catch((e) => say("err", e.message));
  }, [id]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const upd = (patch) => { setP((x) => ({ ...x, ...patch })); setDirty(true); };
  const set = (k) => (e) => upd({ [k]: e.target.value });
  const bodyHtml = useMemo(() => (!p ? "" : p.body_format === "markdown" ? marked.parse(p.body_markdown || "") : p.body_html), [p?.body_markdown, p?.body_html, p?.body_format]);

  function wrap(before, after = before, placeholder = "text") {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, selectionEnd: e, value } = el;
    const sel = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + sel + after + value.slice(e);
    upd({ body_markdown: next });
    requestAnimationFrame(() => { el.focus(); el.selectionStart = s + before.length; el.selectionEnd = s + before.length + sel.length; });
  }
  function line(prefix) {
    const el = ta.current;
    if (!el) return;
    const { selectionStart: s, value } = el;
    const start = value.lastIndexOf("\n", s - 1) + 1;
    upd({ body_markdown: value.slice(0, start) + prefix + value.slice(start) });
  }

  async function act(action, extra = {}) {
    if (action === "publish" && !extra.signoff && !confirm("Publish this post on the live website now?")) return;
    if (action === "unpublish" && !confirm("Take this post off the website? It becomes a draft.")) return;
    setBusy(action); say();
    try {
      const out = await api(`posts/${id}`, { method: "PUT", data: { ...p, tags: p.tags, published_at: p.published_at ? new Date(p.published_at).toISOString() : null, action, ai_applied: aiApplied, ...extra } });
      const words = { save: "Saved.", submit: "Submitted for review. A publisher can now approve it.", publish: "Published. It is live on the blog.", unpublish: "Unpublished. It is now a draft.", reject: "Sent back to draft." };
      say("ok", extra.signoff ? (action === "publish" ? "Signed off and published." : "Signed off and saved.") : words[action]);
      await load();
      return out;
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }

  async function improve(instruction) {
    const text = (instruction ?? ai.instruction).trim();
    if (!text) return;
    setBusy("ai"); say("info", "Claude is revising the post…");
    try {
      const md = p.body_format === "markdown";
      const out = await api("ai/rewrite", { method: "POST", data: { title: p.title, format: md ? "markdown" : "html", content: md ? p.body_markdown : p.body_html, instruction: text } });
      setAi({ instruction: text, proposal: out.content, summary: out.summary });
      setTab("proposal");
      say("ok", "Claude's revision is ready to review.");
    } catch (e) { say("err", e.message); } finally { setBusy(""); }
  }
  async function remove() {
    if (!confirm("Delete this post permanently?")) return;
    try { await api(`posts/${id}`, { method: "DELETE" }); location.href = "/admin/posts"; } catch (e) { say("err", e.message); }
  }

  if (!p) return <><Msg msg={msg} /><p>Loading…</p></>;
  const isMd = p.body_format === "markdown";
  const proposalHtml = ai.proposal ? (isMd ? marked.parse(ai.proposal) : ai.proposal) : "";
  return (
    <>
      <div className="a-head">
        <div><a href="/admin/posts">← Blog posts</a><h1>{p.title || "Untitled"}</h1>
          <p><Badge v={p.status} /> {p.source !== "manual" ? <Badge v={p.source} /> : null} · /{p.slug}/ · updated {fmtDate(p.updated_at)}  · <a href={viewUrl(`/${p.slug}/`)} target="_blank" rel="noopener">{p.status === "published" ? "View live" : "Preview"}</a></p></div>
        <div className="a-row">{dirty ? <span className="a-badge pending">Unsaved changes</span> : null}<button className="a-btn" disabled={!!busy} onClick={() => act("save")}>{busy === "save" ? "Saving…" : "Save"}</button></div>
      </div>
      <Msg msg={msg} />
      <div className="a-editor">
        <div>
          <div className="a-card">
            <Field label="Title"><input value={p.title} onChange={set("title")} style={{ fontSize: "1.1rem", fontWeight: 600 }} /></Field>
            <Field label="URL slug" hint={p.status === "published" ? "(changing it adds a redirect)" : ""}><input value={p.slug} onChange={set("slug")} /></Field>
            <Field label="Excerpt" hint="(shown on the blog grid)"><textarea rows={2} value={p.excerpt} onChange={set("excerpt")} /></Field>
          </div>
          <Tabs value={tab} onChange={setTab} tabs={[["write", isMd ? "Write (Markdown)" : "Edit HTML"], ["preview", "Preview"], ...(ai.proposal ? [["proposal", "Claude's revision"]] : [])]} />
          {tab === "write" ? (
            <>
              {isMd ? (
                <div className="a-row" style={{ marginBottom: 6 }}>
                  <button className="a-btn sm" onClick={() => line("## ")}>H2</button>
                  <button className="a-btn sm" onClick={() => line("### ")}>H3</button>
                  <button className="a-btn sm" onClick={() => wrap("**")}><b>B</b></button>
                  <button className="a-btn sm" onClick={() => wrap("_")}><i>I</i></button>
                  <button className="a-btn sm" onClick={() => line("- ")}>• List</button>
                  <button className="a-btn sm" onClick={() => line("1. ")}>1. List</button>
                  <button className="a-btn sm" onClick={() => line("> ")}>Quote</button>
                  <button className="a-btn sm" onClick={() => wrap("[", "](https://)", "link text")}>Link</button>
                  <button className="a-btn sm" onClick={() => wrap("![", "](https://image-url)", "alt text")}>Image</button>
                  <button className="a-btn sm" onClick={() => wrap("\n| Column | Column |\n| --- | --- |\n| ", " | |\n", "cell")}>Table</button>
                </div>
              ) : <p className="a-muted" style={{ fontSize: ".85rem" }}>This post was imported from WordPress, so it is edited as HTML.</p>}
              <textarea ref={ta} className={`a-in ${isMd ? "" : "a-code"}`} style={{ height: "62vh", fontFamily: isMd ? "ui-monospace,Menlo,Consolas,monospace" : undefined, fontSize: 14 }} value={isMd ? p.body_markdown : p.body_html} onChange={(e) => upd(isMd ? { body_markdown: e.target.value } : { body_html: e.target.value })} />
            </>
          ) : null}
          {tab === "preview" ? <iframe className="a-preview" title="Post preview" srcDoc={articleDoc(p.title, bodyHtml)} sandbox="allow-same-origin allow-popups" /> : null}
          {tab === "proposal" ? (
            <>
              <div className="a-msg info"><b>Claude's revision — not applied yet.</b>{ai.summary ? <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{ai.summary}</div> : null}
                <div className="a-row" style={{ marginTop: 8 }}>
                  <button className="a-btn green sm" onClick={() => { upd(isMd ? { body_markdown: ai.proposal } : { body_html: ai.proposal }); setAiApplied(true); setAi({ ...ai, proposal: "", summary: "" }); setTab("write"); say("ok", review?.required ? "Applied. Save to keep it. A clinician reviewer signs off Claude's text before it goes live." : "Applied. Save to keep it."); }}>Apply</button>
                  <button className="a-btn sm" onClick={() => { setAi({ ...ai, proposal: "", summary: "" }); setTab("write"); }}>Discard</button>
                </div>
              </div>
              <iframe className="a-preview" title="Revision preview" srcDoc={articleDoc(p.title, proposalHtml)} sandbox="allow-same-origin allow-popups" />
            </>
          ) : null}
        </div>
        <div>
          <div className="a-card">
            <h2>Publishing</h2>
            <p className="a-steps"><b>Draft</b> → <b style={{ color: p.status === "pending" ? "#92400E" : undefined }}>Pending review</b> → <b style={{ color: p.status === "published" ? "#166534" : undefined }}>Published</b></p>
            <div className="a-row" style={{ flexDirection: "column", alignItems: "stretch" }}>
              {p.status === "draft" ? <button className="a-btn" disabled={!!busy} onClick={() => act("submit")}>Submit for review</button> : null}
              {canPublish && p.status !== "published" ? <button className="a-btn green" disabled={!!busy} onClick={() => act("publish")}>{busy === "publish" ? "Publishing…" : "Approve & publish"}</button> : null}
              {canPublish && p.status === "pending" ? <button className="a-btn" disabled={!!busy} onClick={() => act("reject")}>Send back to draft</button> : null}
              {canPublish && p.status === "published" ? <button className="a-btn" disabled={!!busy} onClick={() => act("unpublish")}>Unpublish</button> : null}
              {!canPublish && p.status === "pending" ? <p className="a-muted" style={{ margin: 0 }}>Waiting for a publisher to approve.</p> : null}
            </div>
            {review?.required && (review.ai || aiApplied) ? (
              <div style={{ margin: "10px 0", padding: 10, borderRadius: 10, border: `1px solid ${review.signedOff && !dirty ? "#86EFAC" : "#FCD34D"}`, background: review.signedOff && !dirty ? "#F0FDF4" : "#FFFBEB", fontSize: 13 }}>
                <b>Clinician review</b><br />
                {review.signedOff && !dirty ? <>✓ Signed off by {review.reviewedBy} on {fmtDate(review.reviewedAt)}.</> : <>Claude wrote or changed this post, so a clinician reviewer signs off this exact text before it is published.{review.reviewedBy && !review.signedOff ? <><br /><span className="a-muted">The last sign-off was for an earlier version.</span></> : null}</>}
                {review.canSignOff && !(review.signedOff && !dirty) ? (
                  <>
                    <textarea className="a-in" rows={2} placeholder="Note (optional)" value={signNote} onChange={(e) => setSignNote(e.target.value)} style={{ margin: "6px 0" }} />
                    <label style={{ display: "flex", gap: 8, fontWeight: 400 }}><input type="checkbox" checked={signCheck} onChange={(e) => setSignCheck(e.target.checked)} /> I reviewed the medical content of this post as written here.</label>
                    <button className="a-btn green sm" style={{ marginTop: 6, width: "100%" }} disabled={!signCheck || !!busy} onClick={() => act(canPublish ? "publish" : "save", { signoff: true, review_note: signNote })}>{canPublish ? "Sign off & publish" : "Sign off"}</button>
                  </>
                ) : null}
              </div>
            ) : null}
            <Field label="Publish date" hint="(optional; a future date schedules it)"><input type="datetime-local" value={p.published_at || ""} onChange={set("published_at")} /></Field>
          </div>
          <div className="a-card">
            <h3>Featured image</h3>
            <ImageField value={p.featured_image} onChange={(v) => upd({ featured_image: v })} api={api} />
            <Field label="Image alt text"><input value={p.featured_alt} onChange={set("featured_alt")} /></Field>
          </div>
          <div className="a-card">
            <Field label="Author"><input value={p.author_name} onChange={set("author_name")} /></Field>
            <Field label="Categories">
              <div className="a-row">{[...new Set([...CATEGORIES, ...p.categories])].map((c) => (
                <label key={c} style={{ fontSize: ".85rem" }}><input type="checkbox" checked={p.categories.includes(c)} onChange={(e) => upd({ categories: e.target.checked ? [...p.categories, c] : p.categories.filter((x) => x !== c) })} /> {c}</label>
              ))}</div>
            </Field>
            <Field label="Tags" hint="(comma separated)"><input value={p.tags} onChange={set("tags")} /></Field>
          </div>
          <div className="a-card">
            <h3>Search engine listing</h3>
            <Field label="Meta title" hint={`${(p.meta_title || "").length}/60`}><input value={p.meta_title} onChange={set("meta_title")} /></Field>
            <Field label="Meta description" hint={`${(p.meta_description || "").length}/160`}><textarea rows={3} value={p.meta_description} onChange={set("meta_description")} /></Field>
            <div style={{ fontFamily: "Arial", border: "1px solid #E2E8F0", borderRadius: 8, padding: 10 }}>
              <div style={{ color: "#1a0dab", fontSize: 16 }}>{p.meta_title || p.title}</div>
              <div style={{ color: "#006621", fontSize: 12 }}>medicalofficeforce.com › blog › {p.slug}</div>
              <div style={{ color: "#545454", fontSize: 13 }}>{p.meta_description || p.excerpt}</div>
            </div>
          </div>
          <div className="a-card a-ai">
            <h2>✦ Improve with Claude</h2>
            <textarea className="a-in" rows={3} placeholder="e.g. Add a short section on documentation requirements" value={ai.instruction} onChange={(e) => setAi({ ...ai, instruction: e.target.value })} />
            <button className="a-btn ai" style={{ width: "100%", marginTop: 8 }} disabled={busy === "ai"} onClick={() => improve()}>{busy === "ai" ? "Working…" : "Revise"}</button>
            <div style={{ marginTop: 10 }}>
              {["Make it easier to read (grade 8)", "Add an FAQ section with 3 questions", "Shorten by about 30%", "Flag any claims that need a source with [VERIFY]"].map((q) => (
                <button key={q} className="a-btn sm" style={{ margin: "0 6px 6px 0" }} disabled={busy === "ai"} onClick={() => improve(q)}>{q}</button>
              ))}
            </div>
          </div>
          <button className="a-btn danger" onClick={remove}>Delete post</button>
        </div>
      </div>
    </>
  );
}
