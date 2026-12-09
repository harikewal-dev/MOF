"use client";
import { viewUrl } from "./siteLink";
import { useEffect, useState } from "react";
import { marked } from "marked";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg, Badge, Tabs } from "./ui";

const LOC = ["Remote", "Hybrid", "On-site"];
const EMP = ["Full-time", "Part-time", "Contract", "Temporary", "Internship"];

export default function JobEditor({ id, canPublish }) {
  const [j, setJ] = useState(null);
  const [apps, setApps] = useState([]);
  const [tab, setTab] = useState("details");
  const [mode, setMode] = useState("html");
  const [md, setMd] = useState("");
  const [msg, say] = useMsg();
  const [busy, setBusy] = useState(false);
  async function load() { const d = await api(`jobs/${id}`); setJ(d.job); setApps(d.applications); if (!d.job.description_html) setMode("markdown"); }
  useEffect(() => { load().catch((e) => say("err", e.message)); }, [id]);
  const set = (k) => (e) => setJ({ ...j, [k]: e.target.value });
  async function save(status) {
    setBusy(true); say();
    try {
      const data = { ...j, status: status || j.status, ...(mode === "markdown" ? { editor: "markdown", description_markdown: md || "" } : {}) };
      if (mode === "markdown" && !md && j.description_html) delete data.editor;
      await api(`jobs/${id}`, { method: "PUT", data });
      say("ok", status === "open" ? "The role is open and listed on /careers." : status === "closed" ? "The role is closed." : "Saved.");
      setMd(""); setMode("html"); await load();
    } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm("Delete this job and keep its applications in the Applications list?")) return;
    try { await api(`jobs/${id}`, { method: "DELETE" }); location.href = "/admin/jobs"; } catch (e) { say("err", e.message); }
  }
  if (!j) return <><Msg msg={msg} /><p>Loading…</p></>;
  return (
    <>
      <div className="a-head">
        <div><a href="/admin/jobs">← Job postings</a><h1>{j.title}</h1><p><Badge v={j.status} /> · /jobs/{j.slug} · updated {fmtDate(j.updated_at)} · <a href={viewUrl(`/jobs/${j.slug}/`)} target="_blank" rel="noopener">{j.status === "open" ? "View live" : "Preview"}</a></p></div>
        <div className="a-row">
          <button className="a-btn" disabled={busy} onClick={() => save()}>Save</button>
          {canPublish && j.status !== "open" ? <button className="a-btn green" disabled={busy} onClick={() => save("open")}>Open role (publish)</button> : null}
          {canPublish && j.status === "open" ? <button className="a-btn" disabled={busy} onClick={() => save("closed")}>Close role</button> : null}
          {canPublish && j.status !== "draft" ? <button className="a-btn" disabled={busy} onClick={() => save("draft")}>Move to draft</button> : null}
        </div>
      </div>
      <Msg msg={msg} />
      <Tabs value={tab} onChange={setTab} tabs={[["details", "Job details"], ["apps", `Applications (${apps.length})`]]} />
      {tab === "details" ? (
        <div className="a-editor">
          <div className="a-card">
            <Field label="Job title"><input value={j.title} onChange={set("title")} /></Field>
            <Field label="Short summary" hint="(shown on the careers list)"><textarea rows={2} value={j.summary} onChange={set("summary")} /></Field>
            <div className="a-row" style={{ justifyContent: "space-between" }}>
              <label style={{ fontWeight: 600, fontSize: ".85rem" }}>Description and requirements</label>
              <div className="a-row">
                <button type="button" className={`a-btn sm ${mode === "html" ? "primary" : ""}`} onClick={() => setMode("html")}>HTML</button>
                <button type="button" className={`a-btn sm ${mode === "markdown" ? "primary" : ""}`} onClick={() => setMode("markdown")}>Write in Markdown</button>
                <button type="button" className={`a-btn sm ${mode === "preview" ? "primary" : ""}`} onClick={() => setMode("preview")}>Preview</button>
              </div>
            </div>
            {mode === "html" ? <textarea className="a-in a-code" style={{ height: "50vh", marginTop: 6 }} value={j.description_html} onChange={set("description_html")} /> : null}
            {mode === "markdown" ? <><p className="a-muted" style={{ fontSize: ".82rem" }}>Markdown replaces the current description when you save.</p><textarea className="a-in" style={{ height: "50vh", fontFamily: "ui-monospace,Menlo,monospace" }} value={md} onChange={(e) => setMd(e.target.value)} placeholder={"## About the role\n\n## What you will do\n- \n\n## Requirements\n- "} /></> : null}
            {mode === "preview" ? <div className="a-card" style={{ marginTop: 6 }}><div dangerouslySetInnerHTML={{ __html: md ? marked.parse(md) : j.description_html }} /></div> : null}
          </div>
          <div>
            <div className="a-card">
              <Field label="URL slug"><input value={j.slug} onChange={set("slug")} /></Field>
              <Field label="Department"><input value={j.department} onChange={set("department")} placeholder="Care Management" /></Field>
              <Field label="Location type"><select value={j.location_type} onChange={set("location_type")}>{LOC.map((x) => <option key={x}>{x}</option>)}</select></Field>
              <Field label="Location" hint="(city, state or region)"><input value={j.location} onChange={set("location")} placeholder="Athens, GA or United States" /></Field>
              <Field label="Employment type"><select value={j.employment_type} onChange={set("employment_type")}>{EMP.map((x) => <option key={x}>{x}</option>)}</select></Field>
            </div>
            <div className="a-card">
              <h3>How candidates apply</h3>
              <label style={{ display: "block" }}><input type="radio" checked={j.apply_method === "form"} onChange={() => setJ({ ...j, apply_method: "form" })} /> Built-in application form (applications appear in this dashboard)</label>
              <label style={{ display: "block", marginTop: 6 }}><input type="radio" checked={j.apply_method === "link"} onChange={() => setJ({ ...j, apply_method: "link" })} /> External link (Indeed, LinkedIn, email)</label>
              {j.apply_method === "link" ? <Field label="Application link"><input value={j.apply_url} onChange={set("apply_url")} placeholder="https://… or mailto:hr@…" /></Field> : null}
            </div>
            {canPublish ? <button className="a-btn danger" onClick={remove}>Delete job</button> : null}
          </div>
        </div>
      ) : (
        <table className="a-table"><thead><tr><th>Applicant</th><th>Contact</th><th>CV</th><th>Status</th><th>Received</th></tr></thead><tbody>
          {apps.map((a) => <tr key={a.id}><td><b>{a.name}</b></td><td><a href={`mailto:${a.email}`}>{a.email}</a><br />{a.phone}</td><td>{a.resume_url ? <a href={`/api/admin/applications/file?id=${a.id}`} target="_blank" rel="noopener">Download</a> : a.linkedin ? <a href={a.linkedin} target="_blank" rel="noopener">LinkedIn</a> : "—"}</td><td><Badge v={a.status} /></td><td className="a-muted">{fmtDate(a.created_at)}</td></tr>)}
          {!apps.length ? <tr><td colSpan={5} className="a-muted">No applications yet.</td></tr> : null}
        </tbody></table>
      )}
    </>
  );
}
