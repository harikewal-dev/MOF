"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg, Tabs, ImageField } from "./ui";

const TAGS = [["", "All pages"], ["rcm", "Billing / RCM pages first"], ["care", "Care program pages first"]];
const emptyT = { name: "", role: "", quote: "", photo: "", profileUrl: "", profileLabel: "LinkedIn", tags: "", hidden: false };
const emptyC = { title: "", practiceType: "", location: "", services: "", challenge: "", solution: "", quote: "", quoteBy: "", period: "", tags: "", published: false, results: [{ value: "", label: "" }, { value: "", label: "" }, { value: "", label: "" }] };

/** Testimonials & case studies shown on the home page, the demo page, pricing and the service pages. */
export default function ProofEditor() {
  const [v, setV] = useState(null);
  const [tab, setTab] = useState("t");
  const [open, setOpen] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [msg, say] = useMsg();

  useEffect(() => { api("settings/proof").then((d) => setV(d.value)).catch((e) => say("err", e.message)); }, []);
  if (!v) return <p>Loading…</p>;

  const list = tab === "t" ? v.testimonials || [] : v.caseStudies || [];
  const setList = (l) => setV({ ...v, [tab === "t" ? "testimonials" : "caseStudies"]: l });
  const set = (i, k, val) => setList(list.map((x, j) => (j === i ? { ...x, [k]: val } : x)));
  const move = (i, d) => { const n = [...list]; const [x] = n.splice(i, 1); n.splice(i + d, 0, x); setList(n); setOpen(-1); };

  async function save() {
    setBusy(true);
    try { await api("settings/proof", { method: "PUT", data: v }); say("ok", "Saved. The website shows the changes right away."); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }

  return (
    <>
      <div className="a-head">
        <div>
          <h1>Testimonials & case studies</h1>
          <p>Shown on the home page, Book a Demo, Pricing, About, Our Services and the billing and care program pages. Billing pages show billing quotes first; care program pages show care quotes first.</p>
        </div>
        <button className="a-btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      </div>
      <Msg msg={msg} />
      <div className="a-card" style={{ maxWidth: 900 }}>
        <div className="a-grid a-g2">
          <Field label="Section heading"><input value={v.heading || ""} onChange={(e) => setV({ ...v, heading: e.target.value })} /></Field>
          <Field label="Line under the heading"><input value={v.intro || ""} onChange={(e) => setV({ ...v, intro: e.target.value })} /></Field>
        </div>
      </div>

      <Tabs value={tab} onChange={(t) => { setTab(t); setOpen(-1); }} tabs={[["t", `Testimonials (${(v.testimonials || []).length})`], ["c", `Case studies (${(v.caseStudies || []).filter((c) => c.published).length} published)`]]} />

      {tab === "c" ? (
        <div className="a-msg info" style={{ maxWidth: 900 }}>
          Use only real results from a real practice, with their permission, and say over what period (for example "first 90 days, Jan–Mar 2026"). Made-up or untypical results can break FTC advertising rules. Case studies appear on the website only after you tick <b>Published</b>.
        </div>
      ) : null}

      {list.map((x, i) => (
        <div key={i} className="a-card" style={{ maxWidth: 900, marginBottom: 10 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            {tab === "t" && x.photo ? <img src={x.photo} alt="" style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover" }} /> : null}
            <div style={{ flex: 1, minWidth: 0 }}>
              <b>{tab === "t" ? x.name || "New testimonial" : x.title || "New case study"}</b>
              <div className="a-muted" style={{ fontSize: ".85rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {tab === "t" ? (x.hidden ? "Hidden · " : "") + x.role : (x.published ? "Published" : "Draft (not on the website)") + (x.practiceType ? " · " + x.practiceType : "")}
              </div>
            </div>
            <button className="a-btn sm" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button className="a-btn sm" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button className="a-btn sm" onClick={() => setOpen(open === i ? -1 : i)}>{open === i ? "Close" : "Edit"}</button>
            <button className="a-btn sm" onClick={() => { if (window.confirm("Remove this from the list? It disappears from the website after you save.")) setList(list.filter((_, j) => j !== i)); }}>Remove</button>
          </div>

          {open === i && tab === "t" ? (
            <div style={{ marginTop: 12 }}>
              <div className="a-grid a-g2">
                <Field label="Name and credentials"><input value={x.name} placeholder="Jane Smith, MD" onChange={(e) => set(i, "name", e.target.value)} /></Field>
                <Field label="Title or practice"><input value={x.role} placeholder="Smith Family Medicine" onChange={(e) => set(i, "role", e.target.value)} /></Field>
              </div>
              <Field label="Quote"><textarea rows={4} value={x.quote} onChange={(e) => set(i, "quote", e.target.value)} /></Field>
              <div className="a-grid a-g2">
                <Field label="Photo"><ImageField value={x.photo} onChange={(u) => set(i, "photo", u)} api={api} /></Field>
                <div>
                  <Field label="Profile link" hint="(LinkedIn, WebMD… shows people it's a real person)"><input value={x.profileUrl} placeholder="https://www.linkedin.com/in/…" onChange={(e) => set(i, "profileUrl", e.target.value)} /></Field>
                  <Field label="Profile site name"><input value={x.profileLabel} onChange={(e) => set(i, "profileLabel", e.target.value)} /></Field>
                  <Field label="Show first on"><select className="a-in" value={x.tags || ""} onChange={(e) => set(i, "tags", e.target.value)}>{TAGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
                  <label><input type="checkbox" checked={!!x.hidden} onChange={(e) => set(i, "hidden", e.target.checked)} /> Hide from the website</label>
                </div>
              </div>
            </div>
          ) : null}

          {open === i && tab === "c" ? (
            <div style={{ marginTop: 12 }}>
              <Field label="Headline"><input value={x.title} placeholder="Family practice cut claim denials and got paid faster" onChange={(e) => set(i, "title", e.target.value)} /></Field>
              <div className="a-grid a-g2">
                <Field label="Practice type"><input value={x.practiceType} placeholder="Family medicine, 3 providers" onChange={(e) => set(i, "practiceType", e.target.value)} /></Field>
                <Field label="Location"><input value={x.location} placeholder="Georgia" onChange={(e) => set(i, "location", e.target.value)} /></Field>
                <Field label="Services used"><input value={x.services} placeholder="RCM + denial management" onChange={(e) => set(i, "services", e.target.value)} /></Field>
                <Field label="Show first on"><select className="a-in" value={x.tags || ""} onChange={(e) => set(i, "tags", e.target.value)}>{TAGS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
              </div>
              <label style={{ fontWeight: 600, display: "block", margin: "6px 0" }}>Results (up to 3)</label>
              {(x.results || emptyC.results).map((r, k) => (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 8, marginBottom: 6 }}>
                  <input className="a-in" value={r.value} placeholder="32%" onChange={(e) => set(i, "results", (x.results || emptyC.results).map((y, j) => (j === k ? { ...y, value: e.target.value } : y)))} />
                  <input className="a-in" value={r.label} placeholder="fewer claim denials" onChange={(e) => set(i, "results", (x.results || emptyC.results).map((y, j) => (j === k ? { ...y, label: e.target.value } : y)))} />
                </div>
              ))}
              <Field label="The challenge"><textarea rows={3} value={x.challenge} onChange={(e) => set(i, "challenge", e.target.value)} /></Field>
              <Field label="What we did"><textarea rows={3} value={x.solution} onChange={(e) => set(i, "solution", e.target.value)} /></Field>
              <div className="a-grid a-g2">
                <Field label="Quote from the practice (optional)"><textarea rows={2} value={x.quote} onChange={(e) => set(i, "quote", e.target.value)} /></Field>
                <Field label="Quote by"><input value={x.quoteBy} placeholder="Dr. Jane Smith, owner" onChange={(e) => set(i, "quoteBy", e.target.value)} /></Field>
              </div>
              <Field label="Period and source of the numbers" hint="(shown in small print)"><input value={x.period} placeholder="Results from the first 90 days, Jan–Mar 2026, compared with the 90 days before." onChange={(e) => set(i, "period", e.target.value)} /></Field>
              <label><input type="checkbox" checked={!!x.published} onChange={(e) => set(i, "published", e.target.checked)} /> <b>Published</b>: show on the website</label>
            </div>
          ) : null}
        </div>
      ))}
      <button className="a-btn" onClick={() => { setList([...list, tab === "t" ? { ...emptyT } : JSON.parse(JSON.stringify(emptyC))]); setOpen(list.length); }}>
        + Add {tab === "t" ? "a testimonial" : "a case study"}
      </button>
      <div style={{ marginTop: 16 }}><button className="a-btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></div>
    </>
  );
}
