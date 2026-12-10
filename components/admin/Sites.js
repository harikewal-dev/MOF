"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, fmtDate } from "./api";
import { Field, Msg, useMsg } from "./ui";
import DomainPanel from "./DomainPanel";

const STATUS = { live: ["ok", "Live"], draft: ["warn", "Draft"], archived: ["", "Archived"] };
const PER_PAGE = 25;

/** Every website run from this dashboard (MOF team). Built to stay quick with hundreds of sites. */
export default function Sites() {
  const [sites, setSites] = useState(null);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("active");
  const [page, setPage] = useState(1);
  const [domainFor, setDomainFor] = useState(null);
  const [edit, setEdit] = useState(null);
  const [blank, setBlank] = useState(null);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  const [msg, say] = useMsg();
  const load = () => api("sites").then((d) => setSites(d.sites)).catch((e) => say("err", e.message));
  useEffect(() => { load(); }, []);

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (sites || []).filter((s) => {
      if (filter === "active" && s.status === "archived") return false;
      if (filter !== "active" && filter !== "all" && s.status !== filter && !(filter === "attention" && needsAttention(s))) return false;
      if (filter === "attention" && !needsAttention(s)) return false;
      return !t || s.name.toLowerCase().includes(t) || (s.domains || []).some((d) => d.includes(t)) || s.slug.includes(t);
    });
  }, [sites, q, filter]);
  useEffect(() => setPage(1), [q, filter]);
  const shown = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const counts = useMemo(() => ({
    all: sites?.length || 0,
    live: (sites || []).filter((s) => s.status === "live").length,
    draft: (sites || []).filter((s) => s.status === "draft").length,
    attention: (sites || []).filter(needsAttention).length,
  }), [sites]);

  async function open(s, to = "/admin/") {
    await api("sites/select", { method: "POST", data: { id: s.id } });
    window.location.href = to;
  }
  async function setStatus(s, status) {
    try { await api(`sites/${s.id}`, { method: "PUT", data: { status } }); say("ok", `${s.name} is now ${STATUS[status][1].toLowerCase()}.`); load(); } catch (e) { say("err", e.message); }
  }
  async function saveEdit() {
    setBusy(true);
    try { await api(`sites/${edit.id}`, { method: "PUT", data: { name: edit.name, about: edit.about } }); setEdit(null); load(); } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  async function deleteSite() {
    setBusy(true);
    try {
      await api(`sites/${del.site.id}`, { method: "DELETE", data: { confirm: del.text } });
      say("ok", `${del.site.name} was deleted.`);
      setDel(null);
      load();
    } catch (e) { say("err", e.message); } finally { setBusy(false); }
  }
  async function createBlank(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await api("sites", { method: "POST", data: blank });
      await api("sites/select", { method: "POST", data: { id } });
      window.location.href = "/admin/";
    } catch (x) { say("err", x.message); setBusy(false); }
  }

  return (
    <>
      <div className="a-head">
        <div><h1>Websites</h1><p>Pick a website to manage it. Each has its own pages, blog, design, leads and settings, and runs on its own domain.</p></div>
        <div className="a-row">
          <button className="a-btn" onClick={() => setBlank({ name: "", start: "blank", brand: "#0f766e" })}>New blank site</button>
          <a className="a-btn" href="/admin/sites/import">Import an existing website</a>
          <a className="a-btn ai" href="/admin/sites/new">✦ Build a website with AI</a>
        </div>
      </div>
      <Msg msg={msg} />

      {blank ? (
        <form className="a-card" style={{ maxWidth: 760 }} onSubmit={createBlank}>
          <h3>New blank site</h3>
          <Field label="Name"><input required value={blank.name} onChange={(e) => setBlank({ ...blank, name: e.target.value })} /></Field>
          <Field label="Start from">
            {[["blank", "Simple starter design"], ["mof", "Medical Office Force design, empty"], ["copy-pages", "Copy of the MOF site (draft pages)"]].map(([k, l]) => (
              <label key={k} style={{ display: "block", fontWeight: 400 }}><input type="radio" checked={blank.start === k} onChange={() => setBlank({ ...blank, start: k })} /> {l}</label>
            ))}
          </Field>
          <div className="a-row"><button className="a-btn primary" disabled={busy}>Create</button><button type="button" className="a-btn" onClick={() => setBlank(null)}>Cancel</button></div>
        </form>
      ) : null}

      <div className="a-toolbar">
        <input className="a-in" type="search" placeholder={`Search ${counts.all} websites by name or domain`} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 380 }} />
        {[["active", `Active (${counts.live + counts.draft})`], ["live", `Live (${counts.live})`], ["draft", `Draft (${counts.draft})`], ["attention", `Needs attention (${counts.attention})`], ["all", "All"]].map(([k, l]) => (
          <button key={k} className={`a-btn sm ${filter === k ? "primary" : ""}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>

      <div className="a-card" style={{ padding: 0, overflowX: "auto" }}>
        {!sites ? <p style={{ padding: 16 }}>Loading…</p> : !list.length ? <p style={{ padding: 16 }} className="a-muted">No websites match.</p> : (
          <table className="a-table a-sites">
            <thead><tr><th>Website</th><th>Domain</th><th>Status</th><th>Pages</th><th>Leads (30 days)</th><th>Updated</th><th></th></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td>
                    <button className="a-linkbtn" onClick={() => open(s)}><b>{s.name}</b></button>
                    <div className="a-muted" style={{ fontSize: ".8rem" }}>{s.is_default ? "Main site · MOF design" : s.theme?.mode === "snapshot" ? "Imported as is" : s.theme?.mode === "custom" ? "Own design" : "MOF design"}{s.client_logins ? ` · ${s.client_logins} client login${s.client_logins > 1 ? "s" : ""}` : ""}</div>
                  </td>
                  <td>
                    {s.is_default ? <span className="a-muted">Set in Vercel</span> : s.domains?.[0] ? (
                      <>
                        <a href={`https://${s.domains[0]}/`} target="_blank" rel="noopener">{s.domains[0]}</a>
                        <div>{domainBadge(s)}</div>
                      </>
                    ) : <button className="a-btn sm" onClick={() => setDomainFor(s)}>+ Connect domain</button>}
                  </td>
                  <td><span className={`a-badge ${STATUS[s.status]?.[0] || ""}`}>{STATUS[s.status]?.[1] || s.status}</span></td>
                  <td>{s.pages}</td>
                  <td>{s.leads30}</td>
                  <td className="a-muted" style={{ fontSize: ".8rem" }}>{fmtDate(s.updated_at)}</td>
                  <td>
                    <div className="a-row" style={{ flexWrap: "nowrap" }}>
                      <button className="a-btn sm primary" onClick={() => open(s)}>Manage</button>
                      {!s.is_default ? (
                        <>
                          <a className="a-btn sm" href={s.status === "live" && s.domains?.[0] ? `https://${s.domains[0]}/` : `/api/admin/sites/preview?id=${s.id}`} target="_blank" rel="noopener">{s.status === "live" ? "Visit" : "Preview"}</a>
                          <RowMenu label={`More for ${s.name}`}>
                            <button onClick={() => setDomainFor(s)}>Domain & DNS</button>
                            {s.theme?.mode === "custom" ? <button onClick={() => open(s, "/admin/design/")}>Design</button> : null}
                            <button onClick={() => open(s, "/admin/pages/")}>Pages</button>
                            <button onClick={() => setEdit({ id: s.id, name: s.name, about: s.theme?.about || "" })}>Rename / about</button>
                            {s.theme?.mode === "snapshot" && s.theme?.import?.origin ? <a href={`/admin/sites/import?url=${encodeURIComponent(s.theme.import.origin)}`}>Update from original site</a> : null}
                            {s.status !== "live" ? <button onClick={() => setStatus(s, "live")}>Make live</button> : <button onClick={() => setStatus(s, "draft")}>Back to draft</button>}
                            {s.status !== "archived" ? <button onClick={() => { if (confirm(`Archive ${s.name}? It stops showing on its domain. Pages, leads and settings are kept and you can restore it.`)) setStatus(s, "archived"); }}>Archive</button> : <button onClick={() => setStatus(s, "draft")}>Restore</button>}
                            <hr />
                            <button className="danger" onClick={() => setDel({ site: s, text: "" })}>Delete website…</button>
                          </RowMenu>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {list.length > PER_PAGE ? (
        <div className="a-row" style={{ justifyContent: "center", marginTop: 10 }}>
          <button className="a-btn sm" disabled={page === 1} onClick={() => setPage(page - 1)}>← Previous</button>
          <span className="a-muted">Page {page} of {Math.ceil(list.length / PER_PAGE)}</span>
          <button className="a-btn sm" disabled={page * PER_PAGE >= list.length} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      ) : null}

      {edit ? (
        <div className="a-modal" role="dialog" aria-modal="true" aria-label="Rename site">
          <div className="a-card">
            <h3>Rename / about</h3>
            <Field label="Name"><input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="About this business" hint="(Claude uses this when writing for the site)"><textarea rows={4} value={edit.about} onChange={(e) => setEdit({ ...edit, about: e.target.value })} /></Field>
            <div className="a-row"><button className="a-btn primary" disabled={busy} onClick={saveEdit}>Save</button><button className="a-btn" onClick={() => setEdit(null)}>Cancel</button></div>
          </div>
        </div>
      ) : null}
      {del ? (
        <div className="a-modal" role="dialog" aria-modal="true" aria-label="Delete website">
          <div className="a-card">
            <h3>Delete {del.site.name}?</h3>
            <p>This permanently removes the website from the dashboard: its {del.site.pages} pages and their history, blog posts, job postings, redirects, settings and file list{del.site.domains?.length ? <>, and releases {del.site.domains.join(", ")} from hosting</> : null}. It can't be undone.</p>
            <p className="a-muted" style={{ fontSize: ".88rem" }}>A website that has received leads or job applications can only be archived, so no enquiry is lost. To keep everything but hide the site, use Archive instead.</p>
            <Field label={`Type ${del.site.name} to confirm`}><input autoFocus value={del.text} onChange={(e) => setDel({ ...del, text: e.target.value })} /></Field>
            <div className="a-row">
              <button className="a-btn danger" disabled={busy || del.text.trim() !== del.site.name.trim()} onClick={deleteSite}>Delete permanently</button>
              <button className="a-btn" onClick={() => setDel(null)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      {domainFor ? <DomainPanel site={domainFor} onClose={() => { setDomainFor(null); load(); }} /> : null}
    </>
  );
}

function needsAttention(s) {
  if (s.is_default || s.status === "archived") return false;
  if (s.status === "live" && !s.domains?.length) return true;
  return !!(s.domains?.length && s.theme?.domainCheck && !s.theme.domainCheck.ready);
}

function domainBadge(s) {
  const c = s.theme?.domainCheck;
  if (!c) return <span className="a-muted" style={{ fontSize: ".78rem" }}>not checked yet</span>;
  return c.ready ? <span className="a-badge ok" style={{ fontSize: ".72rem" }}>DNS working</span> : <span className="a-badge warn" style={{ fontSize: ".72rem" }}>Waiting for DNS</span>;
}

/**
 * The "⋯" menu of a row. It opens in a layer above the page (fixed position), so the table's scroll box never cuts it
 * off, and flips upwards near the bottom of the window.
 */
function RowMenu({ label, children }) {
  const [pos, setPos] = useState(null);
  const btn = useRef(null);
  const menu = useRef(null);
  useEffect(() => {
    if (!pos) return;
    const close = (e) => { if (!menu.current?.contains(e.target) && !btn.current?.contains(e.target)) setPos(null); };
    const hide = () => setPos(null);
    const key = (e) => { if (e.key === "Escape") setPos(null); };
    document.addEventListener("mousedown", close);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      document.removeEventListener("keydown", key);
    };
  }, [pos]);
  function toggle() {
    if (pos) return setPos(null);
    const r = btn.current.getBoundingClientRect();
    const up = window.innerHeight - r.bottom < 320;
    setPos({ right: Math.max(8, window.innerWidth - r.right), ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  }
  return (
    <>
      <button ref={btn} type="button" className="a-btn sm" aria-label={label} aria-haspopup="menu" aria-expanded={!!pos} onClick={toggle}>⋯</button>
      {pos ? (
        <div ref={menu} role="menu" className="a-popmenu" style={pos} onClick={(e) => { if (e.target.closest("button,a")) setPos(null); }}>
          {children}
        </div>
      ) : null}
    </>
  );
}
