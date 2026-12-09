"use client";
import { useEffect, useState } from "react";
import { api } from "./api";
import { Field, Msg, useMsg, Tabs, ImageField } from "./ui";

/** Design of a site with its own look: stylesheet, fonts, header and footer HTML, favicon. */
export default function Design() {
  const [d, setD] = useState(null);
  const [t, setT] = useState(null);
  const [tab, setTab] = useState("css");
  const [busy, setBusy] = useState(false);
  const [msg, say] = useMsg();
  const [ask, setAsk] = useState("");
  const [asking, setAsking] = useState(false);
  useEffect(() => { api("design").then((x) => { setD(x); setT(x.theme); }).catch((e) => say("err", e.message)); }, []);
  if (!d) return <><h1>Design</h1><Msg msg={msg} /><p>Loading…</p></>;
  if (d.site.mode !== "custom") {
    return <><h1>Design</h1><p>{d.site.name} uses the Medical Office Force design. Change its menu and footer in <a href="/admin/navigation">Header & footer</a>.</p></>;
  }
  async function save() {
    setBusy(true);
    try { await api("design", { method: "PUT", data: t }); say("ok", "Saved. Open the site (or Preview) to see it."); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  async function restyle(e) {
    e.preventDefault();
    setAsking(true);
    say("info", "Claude is reworking the design…");
    try {
      const r = await api("ai/site-build", { method: "POST", data: { step: "restyle", instruction: ask, css: t.css, headerHtml: t.headerHtml, footerHtml: t.footerHtml } });
      setT({ ...t, ...r.theme });
      setAsk("");
      say("ok", "Done. Check it with Preview after saving, or press Save design to keep it. Reload the page to throw it away.");
    } catch (x) { say("err", x.message); } finally { setAsking(false); }
  }
  const code = (k, rows = 18, ph = "") => <textarea className="a-code" rows={rows} spellCheck={false} value={t[k] || ""} placeholder={ph} onChange={(e) => setT({ ...t, [k]: e.target.value })} />;
  const tabs = [["css", "Stylesheet (CSS)"], ["header", "Header"], ["footer", "Footer"], ["brand", "Fonts & icon"], ...(d.canEditCode ? [["code", "Code snippets"]] : [])];
  return (
    <>
      <div className="a-head">
        <div><h1>Design: {d.site.name}</h1><p>This site's own look. Pages use the classes from this stylesheet; Claude also reads it when you ask for page changes, so new sections match.</p></div>
        <div className="a-row">
          <a className="a-btn" href={`/api/admin/sites/preview?id=${d.site.id}`} target="_blank" rel="noopener">Preview ↗</a>
          <button className="a-btn primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save design"}</button>
        </div>
      </div>
      <Msg msg={msg} />
      <form className="a-card a-ai-box" onSubmit={restyle}>
        <label htmlFor="ds-ask"><b>✦ Ask Claude to change the design</b></label>
        <div className="a-row" style={{ marginTop: 6 }}>
          <input id="ds-ask" className="a-in" style={{ flex: 1 }} value={ask} placeholder="e.g. make it feel warmer, use a green accent, bigger headings, sticky header with phone number" onChange={(e) => setAsk(e.target.value)} />
          <button className="a-btn ai" disabled={asking || !ask.trim()}>{asking ? "Working…" : "Change design"}</button>
        </div>
      </form>
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      <div className="a-card">
        {tab === "css" ? <>{code("css", 26)}<p className="a-muted" style={{ fontSize: ".85rem" }}>Tip: set colors and fonts once at the top in <code>:root</code> (for example <code>--brand</code>, <code>--font-body</code>); the built-in blog, careers and form pages use them too.</p></> : null}
        {tab === "header" ? <>{code("headerHtml", 14)}<p className="a-muted" style={{ fontSize: ".85rem" }}>Shown at the top of every page. Links like <code>/about</code> work as written. Scripts are removed; use Code snippets (MOF team) for those.</p></> : null}
        {tab === "footer" ? code("footerHtml", 14) : null}
        {tab === "brand" ? (
          <div className="a-grid a-g2">
            <Field label="Font stylesheet link" hint="(for example from Google Fonts)"><input value={t.fontsHref || ""} placeholder="https://fonts.googleapis.com/css2?family=…" onChange={(e) => setT({ ...t, fontsHref: e.target.value })} /></Field>
            <Field label="Browser tab icon (favicon)"><ImageField value={t.favicon || ""} onChange={(u) => setT({ ...t, favicon: u })} api={api} /></Field>
            <Field label="About this business" hint="(Claude uses this when writing for the site)"><textarea rows={4} value={t.about || ""} onChange={(e) => setT({ ...t, about: e.target.value })} /></Field>
          </div>
        ) : null}
        {tab === "code" && d.canEditCode ? (
          <>
            <Field label="Code in every page (head)" hint="(analytics or chat widgets; runs only on the live domain, never in Preview)">{code("headHtml", 8)}</Field>
            <Field label="Code at the end of every page">{code("bodyEndHtml", 8)}</Field>
          </>
        ) : null}
      </div>
    </>
  );
}
